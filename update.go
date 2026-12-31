package main

import (
	"archive/zip"
	"context"
	"crypto/sha256"
	"debug/pe"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const (
	latestURL    = "https://api.github.com/repos/jieumprj/ToonJieum/releases/latest"
	downloadURL  = "https://github.com/jieumprj/ToonJieum/releases/download/"
	appFile      = "ToonJieum.exe"
	updatePrefix = ".toonjieum-update-"
	maxZip       = 512 << 20
)

// Keep the executable last. Never replace an entire installation directory:
// it can contain the user's exports or unrelated files.
var packageFiles = []string{
	"GUIDE.txt", "OFL.txt", "Desktop-LICENSES.txt",
	"runtime/bin/codex.exe", "runtime/bin/codex-code-mode-host.exe",
	"runtime/codex-package.json", "runtime/Codex-LICENSE.txt", "runtime/Codex-NOTICE.txt",
	"runtime/codex-resources/codex-command-runner.exe",
	"runtime/codex-resources/codex-windows-sandbox-setup.exe", appFile,
}

var releaseVersion = regexp.MustCompile(`^(0|[1-9][0-9]{0,4})\.(0|[1-9][0-9]{0,4})(\.(0|[1-9][0-9]{0,4}))?$`)

func newerVersion(next, current string) bool {
	if !releaseVersion.MatchString(next) || !releaseVersion.MatchString(current) {
		return false
	}
	number := func(s string) [3]int {
		var out [3]int
		for i, v := range strings.Split(s, ".") {
			out[i], _ = strconv.Atoi(v)
		}
		return out
	}
	a, b := number(next), number(current)
	for i := range a {
		if a[i] != b[i] {
			return a[i] > b[i]
		}
	}
	return false
}

type releaseAsset struct {
	Name, State, Digest string
	Size                int64
}
type githubRelease struct {
	Tag               string `json:"tag_name"`
	Draft, Prerelease bool
	Assets            []releaseAsset
}
type updatePackage struct {
	version, address, checksum string
	size                       int64
}

func (r githubRelease) selectPackage(current, arch string) *updatePackage {
	version, tagged := strings.CutPrefix(r.Tag, "v")
	platform := map[string]string{"amd64": "x64", "arm64": "arm64"}[arch]
	if !tagged || r.Draft || r.Prerelease || platform == "" || !newerVersion(version, current) {
		return nil
	}
	name := "ToonJieum-" + version + "-Windows-" + platform + ".zip"
	for _, a := range r.Assets {
		if a.Name != name || a.State != "uploaded" || a.Size <= 0 || a.Size > maxZip {
			continue
		}
		sum, ok := strings.CutPrefix(a.Digest, "sha256:")
		if raw, err := hex.DecodeString(sum); !ok || err != nil || len(raw) != sha256.Size {
			continue
		}
		// Construct the URL ourselves. No URLs or commands from release notes.
		return &updatePackage{version, downloadURL + r.Tag + "/" + name, strings.ToLower(sum), a.Size}
	}
	return nil
}

func allowUpdateURL(u *url.URL) bool {
	if u.Scheme != "https" || u.User != nil {
		return false
	}
	switch u.Host {
	case "api.github.com", "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com":
		return true
	}
	return false
}
func getUpdate(ctx context.Context, address string) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil || !allowUpdateURL(req.URL) {
		return nil, errors.New("invalid update URL")
	}
	req.Header.Set("User-Agent", "ToonJieum/"+strings.TrimSpace(appVersion))
	client := http.Client{CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) > 4 || !allowUpdateURL(req.URL) {
			return errors.New("invalid update redirect")
		}
		return nil
	}}
	res, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	if res.StatusCode != http.StatusOK {
		res.Body.Close()
		return nil, fmt.Errorf("update HTTP %d", res.StatusCode)
	}
	return res, nil
}
func latestPackage(ctx context.Context, current, arch string) (*updatePackage, error) {
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	res, err := getUpdate(ctx, latestURL)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	var r githubRelease
	if err = json.NewDecoder(io.LimitReader(res.Body, 2<<20)).Decode(&r); err != nil {
		return nil, err
	}
	return r.selectPackage(current, arch), nil
}

type updatePlan struct {
	Parent  int
	Restart bool
	Hashes  map[string]string
}

func (p *updatePackage) prepare(ctx context.Context, base, arch string, progress func(int)) (string, *updatePlan, error) {
	ctx, cancel := context.WithTimeout(ctx, 15*time.Minute)
	defer cancel()
	stage, err := os.MkdirTemp(base, updatePrefix)
	if err != nil {
		return "", nil, err
	}
	ok := false
	defer func() {
		if !ok {
			os.RemoveAll(stage)
		}
	}()
	res, err := getUpdate(ctx, p.address)
	if err != nil {
		return "", nil, err
	}
	defer res.Body.Close()
	f, err := os.Create(filepath.Join(stage, "release.zip"))
	if err != nil {
		return "", nil, err
	}
	defer f.Close()
	hash := sha256.New()
	reader := io.LimitReader(res.Body, p.size+1)
	writer := io.MultiWriter(f, hash)
	var total int64
	last := -1
	buf := make([]byte, 128<<10)
	for {
		n, readErr := reader.Read(buf)
		if n > 0 {
			if _, err = writer.Write(buf[:n]); err != nil {
				return "", nil, err
			}
			total += int64(n)
			if pct := int(total * 100 / p.size); pct != last {
				progress(pct)
				last = pct
			}
		}
		if readErr == io.EOF {
			break
		}
		if readErr != nil {
			return "", nil, readErr
		}
	}
	if total != p.size || hex.EncodeToString(hash.Sum(nil)) != p.checksum {
		return "", nil, errors.New("invalid release digest")
	}
	z, err := zip.NewReader(f, total)
	if err != nil {
		return "", nil, err
	}
	plan, err := unpackUpdate(ctx, stage, arch, z)
	if err != nil {
		return "", nil, err
	}
	f.Close()
	if err = os.Remove(f.Name()); err != nil {
		return "", nil, err
	}
	ok = true
	return stage, plan, nil
}

func unpackUpdate(ctx context.Context, stage, arch string, z *zip.Reader) (*updatePlan, error) {
	allowed := map[string]bool{}
	for _, name := range packageFiles {
		allowed[name] = true
	}
	plan := &updatePlan{Parent: os.Getpid(), Hashes: map[string]string{}}
	remaining := uint64(1 << 30)
	if len(z.File) != len(packageFiles) {
		return nil, errors.New("incomplete release")
	}
	for _, entry := range z.File {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		size := entry.UncompressedSize64
		if !allowed[entry.Name] || !entry.Mode().IsRegular() || size == 0 || size > remaining {
			return nil, errors.New("invalid release entry")
		}
		delete(allowed, entry.Name)
		remaining -= size
		path := filepath.Join(stage, "next", filepath.FromSlash(entry.Name))
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			return nil, err
		}
		src, err := entry.Open()
		if err != nil {
			return nil, err
		}
		sum, err := writeUpdateFile(ctx, path, src, int64(size))
		src.Close()
		if err != nil {
			return nil, err
		}
		plan.Hashes[entry.Name] = sum
	}
	exe, err := pe.Open(filepath.Join(stage, "next", appFile))
	if err != nil {
		return nil, err
	}
	defer exe.Close()
	machine := map[string]uint16{"arm64": pe.IMAGE_FILE_MACHINE_ARM64, "amd64": pe.IMAGE_FILE_MACHINE_AMD64}[arch]
	if machine == 0 || exe.Machine != machine {
		return nil, errors.New("wrong release architecture")
	}
	return plan, nil
}

type cancelReader struct {
	ctx context.Context
	src io.Reader
}

func (r cancelReader) Read(p []byte) (int, error) {
	if err := r.ctx.Err(); err != nil {
		return 0, err
	}
	return r.src.Read(p)
}

func writeUpdateFile(ctx context.Context, path string, src io.Reader, size int64) (string, error) {
	out, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0700)
	if err != nil {
		return "", err
	}
	h := sha256.New()
	n, err := io.Copy(io.MultiWriter(out, h), cancelReader{ctx, io.LimitReader(src, size+1)})
	if err == nil {
		err = out.Sync()
	}
	closeErr := out.Close()
	if err != nil {
		return "", err
	}
	if closeErr != nil {
		return "", closeErr
	}
	if n != size {
		return "", errors.New("unexpected release length")
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}
