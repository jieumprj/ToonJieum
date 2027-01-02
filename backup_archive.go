package main

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"image/png"
	"io"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"
)

const (
	libraryFile  = "library.json"
	manifestFile = "manifest.json"
	maxLibrary   = (32 << 20) - 128
	maxPictures  = 50000
)

var (
	invalidBackup = errors.New("백업 형식이 다르거나 파일이 손상됐어요. 다른 툰지음 ZIP을 선택해 주세요.")
	backupIO      = errors.New("백업을 저장하지 못했어요. 백업 폴더 연결, 쓰기 권한과 여유 공간을 확인해 주세요.")
)

type backupManifest struct {
	Format  string            `json:"format"`
	Version int               `json:"version"`
	Scope   string            `json:"scope"`
	Created time.Time         `json:"created"`
	Files   map[string]string `json:"files"`
}

func digest(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func records(doc M, key string) []any { items, _ := doc[key].([]any); return items }
func str(m M, key string) string      { v, _ := m[key].(string); return v }

// Keep all revisions, including nested proposals, without treating prose that
// happens to look like a file ID as an attachment.
func visitPictures(v any, depth int, visit func(string) string) error {
	if depth > 64 {
		return invalidBackup
	}
	switch x := v.(type) {
	case M:
		for k, val := range x {
			switch k {
			case "sheet", "candidate", "sample", "image", "reference", "photo":
				if val == nil || val == "" || (k == "image" && val == "rain") {
					continue
				}
				name, ok := val.(string)
				if !ok || !validID.MatchString(name) {
					return invalidBackup
				}
				x[k] = visit(name)
			default:
				if err := visitPictures(val, depth+1, visit); err != nil {
					return err
				}
			}
		}
	case []any:
		for _, child := range x {
			if err := visitPictures(child, depth+1, visit); err != nil {
				return err
			}
		}
	}
	return nil
}

// A ZIP may have valid hashes but contain records that the editor cannot open.
func validRevision(work M) bool {
	if work == nil {
		return false
	}
	if work["plan"] != nil {
		plan, ok := work["plan"].(M)
		if !ok || len(records(plan, "panels")) == 0 {
			return false
		}
		for _, item := range records(plan, "panels") {
			panel, ok := item.(M)
			if !ok {
				return false
			}
			for _, key := range []string{"versions", "bubbles"} {
				if panel[key] == nil {
					continue
				}
				list, ok := panel[key].([]any)
				if !ok {
					return false
				}
				for _, entry := range list {
					if _, ok := entry.(M); !ok {
						return false
					}
				}
			}
		}
	}
	if work["art"] != nil {
		art, ok := work["art"].(M)
		if !ok {
			return false
		}
		if art["characters"] != nil {
			characters, ok := art["characters"].([]any)
			if !ok {
				return false
			}
			for _, item := range characters {
				c, _ := item.(M)
				if _, ok := c["name"].(string); !ok {
					return false
				}
			}
		}
	}
	return true
}

func parseLibrary(data []byte, scope string) (M, []string, error) {
	var doc M
	if len(data) > maxLibrary || json.Unmarshal(data, &doc) != nil || doc == nil {
		return nil, nil, invalidBackup
	}
	works, people := records(doc, "works"), records(doc, "people")
	switch scope {
	case "all", "works":
		if len(works) == 0 {
			return nil, nil, invalidBackup
		}
	case "people":
		if len(works) != 0 || len(people) == 0 {
			return nil, nil, invalidBackup
		}
	default:
		return nil, nil, invalidBackup
	}
	for _, key := range []string{"works", "people", "presets"} {
		if _, ok := doc[key].([]any); !ok && doc[key] != nil {
			return nil, nil, invalidBackup
		}
		seen := map[string]bool{}
		for _, item := range records(doc, key) {
			m, ok := item.(M)
			if !ok {
				return nil, nil, invalidBackup
			}
			if key == "presets" {
				continue
			}
			uid := str(m, "id")
			if uid == "" || seen[uid] {
				return nil, nil, invalidBackup
			}
			seen[uid] = true
			if key == "works" {
				_, title := m["title"].(string)
				_, story := m["story"].(string)
				_, history := m["history"].([]any)
				if !title || !story || !history {
					return nil, nil, invalidBackup
				}
				if !validRevision(m) {
					return nil, nil, invalidBackup
				}
				for _, item := range records(m, "history") {
					revision, _ := item.(M)
					if !validRevision(revision) {
						return nil, nil, invalidBackup
					}
				}
			} else {
				draft, _ := m["draft"].(M)
				if _, ok := draft["name"].(string); !ok {
					return nil, nil, invalidBackup
				}
				if _, ok := draft["description"].(string); !ok {
					return nil, nil, invalidBackup
				}
				if m["active"] != nil {
					active, _ := m["active"].(M)
					if str(active, "name") == "" || !validID.MatchString(str(active, "sheet")) {
						return nil, nil, invalidBackup
					}
				}
			}
		}
	}
	refs := map[string]bool{}
	err := visitPictures(doc, 0, func(name string) string { refs[name] = true; return name })
	if err != nil || len(refs) > maxPictures {
		return nil, nil, invalidBackup
	}
	names := make([]string, 0, len(refs))
	for name := range refs {
		names = append(names, name)
	}
	slices.Sort(names)
	return doc, names, nil
}

func subset(data []byte, r backupRequest) ([]byte, error) {
	if r.Scope == "all" {
		return data, nil
	}
	var doc M
	if json.Unmarshal(data, &doc) != nil {
		return nil, invalidBackup
	}
	result := M{}
	for key, ids := range map[string][]string{"works": r.WorkIDs, "people": r.PersonIDs} {
		wanted := map[string]bool{}
		for _, uid := range ids {
			wanted[uid] = true
		}
		items := []any{}
		for _, item := range records(doc, key) {
			m, _ := item.(M)
			if uid := str(m, "id"); wanted[uid] {
				items = append(items, m)
				delete(wanted, uid)
			}
		}
		if len(wanted) > 0 {
			return nil, errors.New("선택한 항목을 찾지 못했어요. 다시 선택해 주세요.")
		}
		result[key] = items
	}
	if list := records(result, "works"); len(list) > 0 {
		result["active"] = list[0].(M)["id"]
	}
	return json.Marshal(result)
}

func (a *app) createBackup(ctx context.Context, folder, label, scope string, data []byte) (string, error) {
	_, names, err := parseLibrary(data, scope)
	if err != nil {
		return "", errors.New("작품 및 인물 자료를 읽을 수 없어요. 선택 항목과 저장된 자료를 확인해 주세요.")
	}
	if os.MkdirAll(folder, 0700) != nil {
		return "", backupIO
	}
	f, err := os.CreateTemp(folder, ".toonjieum-*.tmp")
	if err != nil {
		return "", backupIO
	}
	defer os.Remove(f.Name())
	defer f.Close()
	z := zip.NewWriter(f)
	now := time.Now()
	manifest := backupManifest{"ToonJieum", 1, scope, now.UTC(), map[string]string{}}
	add := func(name string, b []byte) error {
		method := uint16(zip.Store)
		if name == libraryFile || name == manifestFile {
			method = zip.Deflate
		}
		entry, err := z.CreateHeader(&zip.FileHeader{Name: name, Method: method, Modified: now})
		if err != nil {
			return backupIO
		}
		if _, err = entry.Write(b); err != nil {
			return backupIO
		}
		manifest.Files[name] = digest(b)
		return nil
	}
	if err = add(libraryFile, data); err != nil {
		return "", err
	}
	for _, name := range names {
		if ctx.Err() != nil {
			return "", ctx.Err()
		}
		b, err := a.readArt(name)
		if err != nil {
			return "", errors.New("원본 그림을 찾지 못해 백업을 중단했어요. 누락된 파일은 " + name + ".png입니다.")
		}
		if err = add(name+".png", b); err != nil {
			return "", err
		}
	}
	meta, _ := json.Marshal(manifest)
	if add(manifestFile, meta) != nil || z.Close() != nil || f.Sync() != nil || f.Close() != nil {
		return "", backupIO
	}
	// Publish only archives that the restore reader can actually read.
	if _, err = readBackup(ctx, f.Name(), digest(meta), nil); err != nil {
		return "", err
	}
	dest := filepath.Join(folder, "ToonJieum-"+label+"-"+now.Format("20060102-150405")+"-"+id()[:8]+".zip")
	if ctx.Err() != nil {
		return "", ctx.Err()
	}
	if os.Rename(f.Name(), dest) != nil {
		return "", backupIO
	}
	return dest, nil
}

type backupInfo struct {
	Scope       string    `json:"scope"`
	Created     time.Time `json:"created"`
	Works       int       `json:"works"`
	People      int       `json:"people"`
	Pictures    int       `json:"pictures"`
	doc         M
	fingerprint string
}

func readEntry(f *zip.File, limit int) ([]byte, error) {
	if f == nil || f.UncompressedSize64 > uint64(limit) {
		return nil, invalidBackup
	}
	r, err := f.Open()
	if err != nil {
		return nil, invalidBackup
	}
	defer r.Close()
	data, err := io.ReadAll(io.LimitReader(r, int64(limit+1)))
	if err != nil || len(data) > limit || uint64(len(data)) != f.UncompressedSize64 {
		return nil, invalidBackup
	}
	return data, nil
}

// No ZIP path is ever extracted. Only IDs from the validated library are
// passed to the importer. Recheck every byte even after a successful preview.
func readBackup(ctx context.Context, path, expected string, importImage func(string, []byte) error) (*backupInfo, error) {
	z, err := zip.OpenReader(path)
	if err != nil {
		return nil, invalidBackup
	}
	defer z.Close()
	if len(z.File) > maxPictures+2 {
		return nil, invalidBackup
	}
	files := map[string]*zip.File{}
	for _, f := range z.File {
		if files[f.Name] != nil || !f.Mode().IsRegular() || (f.Name != manifestFile && f.Name != libraryFile && (!strings.HasSuffix(f.Name, ".png") || !validID.MatchString(strings.TrimSuffix(f.Name, ".png")))) {
			return nil, invalidBackup
		}
		files[f.Name] = f
	}
	raw, err := readEntry(files[manifestFile], 8<<20)
	var meta backupManifest
	if err != nil || json.Unmarshal(raw, &meta) != nil || meta.Format != "ToonJieum" || meta.Version != 1 || meta.Created.IsZero() || len(meta.Files)+1 != len(files) {
		return nil, invalidBackup
	}
	if expected != "" && digest(raw) != expected {
		return nil, errors.New("검사한 백업 파일이 변경됐어요. 다시 검사해 주세요.")
	}
	data, err := readEntry(files[libraryFile], maxLibrary)
	if err != nil || meta.Files[libraryFile] != digest(data) {
		return nil, invalidBackup
	}
	doc, names, err := parseLibrary(data, meta.Scope)
	if err != nil || len(names)+2 != len(files) {
		return nil, invalidBackup
	}
	for _, name := range names {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		filename := name + ".png"
		b, err := readEntry(files[filename], 32<<20)
		if err != nil || digest(b) != meta.Files[filename] {
			return nil, invalidBackup
		}
		config, err := png.DecodeConfig(bytes.NewReader(b))
		if err != nil || int64(config.Width)*int64(config.Height) > 24_000_000 {
			return nil, invalidBackup
		}
		if _, err = png.Decode(bytes.NewReader(b)); err != nil {
			return nil, invalidBackup
		}
		if importImage != nil {
			if err = importImage(name, b); err != nil {
				return nil, err
			}
		}
	}
	return &backupInfo{meta.Scope, meta.Created, len(records(doc, "works")), len(records(doc, "people")), len(names), doc, digest(raw)}, nil
}
