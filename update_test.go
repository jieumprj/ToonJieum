package main

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestUpdateSelection(t *testing.T) {
	for _, tt := range []struct {
		next, old string
		newer     bool
	}{
		{"0.1.1", "0.1", true}, {"0.10", "0.9.1", true}, {"0.1", "0.1.0", false}, {"0.2", "1.0", false}, {"0.3-beta", "0.2", false}, {"0.2/../bad", "0.1", false},
	} {
		if newerVersion(tt.next, tt.old) != tt.newer {
			t.Error(tt)
		}
	}
	r := githubRelease{Tag: "v0.2"}
	for _, platform := range []string{"arm64", "x64"} {
		r.Assets = append(r.Assets, releaseAsset{"ToonJieum-0.2-Windows-" + platform + ".zip", "uploaded", "sha256:" + strings.Repeat("a", 64), 100})
	}
	for arch, platform := range map[string]string{"amd64": "x64", "arm64": "arm64"} {
		p := r.selectPackage("0.1", arch)
		if p == nil || p.address != downloadURL+"v0.2/ToonJieum-0.2-Windows-"+platform+".zip" {
			t.Fatal(arch, p)
		}
	}
	if r.selectPackage("0.2", "amd64") != nil || r.selectPackage("0.1", "386") != nil {
		t.Fatal("invalid upgrade")
	}
	r.Prerelease = true
	if r.selectPackage("0.1", "amd64") != nil {
		t.Fatal("prerelease")
	}
	r.Prerelease = false
	r.Assets[0].Digest = ""
	if r.selectPackage("0.1", "arm64") != nil {
		t.Fatal("missing SHA-256")
	}
	for _, s := range []string{"http://github.com", "https://github.com.bad.example", "https://other@github.com", "https://example.com"} {
		u, _ := url.Parse(s)
		if allowUpdateURL(u) {
			t.Error(s)
		}
	}
}

func updateFixture(t *testing.T) (string, string, *updatePlan) {
	t.Helper()
	base := filepath.Join(t.TempDir(), "툰지음 테스트")
	if err := os.Mkdir(base, 0700); err != nil {
		t.Fatal(err)
	}
	stage, err := os.MkdirTemp(base, updatePrefix)
	if err != nil {
		t.Fatal(err)
	}
	p := &updatePlan{Parent: os.Getpid(), Hashes: map[string]string{}}
	for _, name := range packageFiles {
		for _, v := range []string{"old", "new"} {
			root := base
			if v == "new" {
				root = filepath.Join(stage, "next")
			}
			path := filepath.Join(root, name)
			if err = os.MkdirAll(filepath.Dir(path), 0700); err != nil {
				t.Fatal(err)
			}
			data := []byte(v + name)
			if err = os.WriteFile(path, data, 0600); err != nil {
				t.Fatal(err)
			}
			if v == "new" {
				h := sha256.Sum256(data)
				p.Hashes[name] = hex.EncodeToString(h[:])
			}
		}
	}
	return base, stage, p
}

func TestUpdateInstall(t *testing.T) {
	for _, scenario := range []string{"success", "restart", "tamper", "blocked", "launch failed"} {
		t.Run(scenario, func(t *testing.T) {
			base, stage, p := updateFixture(t)
			user := filepath.Join(base, "library.json")
			if err := os.WriteFile(user, []byte("story"), 0600); err != nil {
				t.Fatal(err)
			}
			p.Restart = scenario == "restart" || scenario == "launch failed"
			switch scenario {
			case "tamper":
				if err := os.WriteFile(filepath.Join(stage, "next", appFile), []byte("bad"), 0600); err != nil {
					t.Fatal(err)
				}
			case "blocked":
				path := filepath.Join(base, appFile)
				if err := os.Remove(path); err != nil {
					t.Fatal(err)
				}
				if err := os.Mkdir(path, 0700); err != nil {
					t.Fatal(err)
				}
			}
			launched := false
			err := p.install(base, filepath.Base(stage), func() error {
				launched = true
				if scenario == "launch failed" {
					return errors.New("cannot launch")
				}
				return nil
			})
			ok := scenario == "success" || scenario == "restart"
			if (err == nil) != ok || launched != p.Restart {
				t.Fatal(err, launched)
			}
			version := "old"
			if ok {
				version = "new"
			}
			for _, name := range packageFiles {
				if name == appFile && scenario == "blocked" {
					continue
				}
				b, e := os.ReadFile(filepath.Join(base, name))
				if e != nil || string(b) != version+name {
					t.Fatal(name, e, err)
				}
			}
			if data, _ := os.ReadFile(user); string(data) != "story" {
				t.Fatal("user data changed")
			}
		})
	}
}

type updateTransport func(r *http.Request) (*http.Response, error)

func (f updateTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestUpdateRejection(t *testing.T) {
	base := t.TempDir()
	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	for i, name := range packageFiles {
		if i == 0 {
			name = "../outside"
		}
		f, err := z.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		io.WriteString(f, "contents")
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}
	old := http.DefaultTransport
	defer func() { http.DefaultTransport = old }()
	http.DefaultTransport = updateTransport(func(r *http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 200, Body: io.NopCloser(bytes.NewReader(buf.Bytes()))}, nil
	})
	p := updatePackage{"0.2", downloadURL + "v0.2/test.zip", "wrong", int64(buf.Len())}
	for _, reason := range []string{"digest", "entry"} {
		_, _, err := p.prepare(t.Context(), base, "arm64", func(int) {})
		if err == nil || !strings.Contains(err.Error(), reason) {
			t.Fatal(err)
		}
		if files, _ := os.ReadDir(base); len(files) != 0 {
			t.Fatal("staging not cleaned")
		}
		hash := sha256.Sum256(buf.Bytes())
		p.checksum = hex.EncodeToString(hash[:])
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, _, err := p.prepare(ctx, base, "amd64", func(int) {}); err == nil {
		t.Fatal("cancel ignored")
	}
}

// Opt-in smoke test against the actual public release, inside a temporary
// directory. No downloaded executable is launched.
func TestUpdatePublishedPackage(t *testing.T) {
	arch := os.Getenv("TEST_TOONJIEUM_UPDATE")
	if arch == "" {
		t.Skip("set TEST_TOONJIEUM_UPDATE to amd64 or arm64")
	}
	p, err := latestPackage(t.Context(), "0.0", arch)
	if err != nil || p == nil {
		t.Fatal(err, p)
	}
	base := t.TempDir()
	stage, plan, err := p.prepare(t.Context(), base, arch, func(int) {})
	if err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(filepath.Join(base, appFile), []byte("old"), 0700); err != nil {
		t.Fatal(err)
	}
	if err = plan.install(base, filepath.Base(stage), nil); err != nil {
		t.Fatal(err)
	}
	t.Log(p.version, arch, "verified and installed")
}
