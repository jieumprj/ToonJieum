package main

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func backupPNG(t *testing.T, red byte) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, 1, 1))
	img.Set(0, 0, color.RGBA{red, 0, 0, 255})
	var b bytes.Buffer
	if err := png.Encode(&b, img); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}
func backupFixture(t *testing.T) (*backupManager, []byte, []string) {
	t.Helper()
	a := &app{dir: t.TempDir()}
	ids := []string{}
	for i := range 6 {
		name, err := a.storeImage(backupPNG(t, byte(i)))
		if err != nil {
			t.Fatal(err)
		}
		ids = append(ids, name)
	}
	work := M{"id": "w1", "title": "비", "story": ids[5], "style": "웹툰", "history": []M{{"art": M{"sample": ids[0]}}}, "plan": M{"panels": []M{{"image": ids[1], "versions": []M{{"image": ids[0]}}, "proposal": M{"reference": ids[1], "image": ids[2]}, "bubbles": []M{{"text": "비가 와"}}}}}}
	doc := M{"active": "w1", "workspaceName": "공방", "works": []M{work, {"id": "w2", "title": "밤", "story": "", "history": []M{}, "plan": M{"panels": []M{{"image": "rain"}}}}}, "people": []M{{"id": "p1", "draft": M{"name": "유나", "description": ""}, "active": M{"name": "유나", "sheet": ids[3]}, "photo": ids[4]}}}
	b, _ := json.Marshal(doc)
	for k, v := range map[string][]byte{libraryFile: b, "auth.json": []byte("private")} {
		if err := writeFile(filepath.Join(a.dir, k), v); err != nil {
			t.Fatal(err)
		}
	}
	return &backupManager{app: a, defaultFolder: t.TempDir()}, b, ids
}
func backupCall(t *testing.T, m *backupManager, r backupRequest) M {
	t.Helper()
	b, _ := json.Marshal(r)
	v, err := m.request(context.Background(), string(b))
	if err != nil {
		t.Fatal(err)
	}
	return v.(M)
}
func TestBackupRoundTrip(t *testing.T) {
	m, data, ids := backupFixture(t)
	ctx := context.Background()
	for _, tc := range []struct {
		scope         string
		works, people []string
		count         int
	}{
		{"all", nil, nil, 5}, {"works", []string{"w1"}, nil, 3}, {"works", []string{"w1"}, []string{"p1"}, 5}, {"people", nil, []string{"p1"}, 2},
	} {
		t.Run(tc.scope, func(t *testing.T) {
			path := backupCall(t, m, backupRequest{Action: "create", Scope: tc.scope, WorkIDs: tc.works, PersonIDs: tc.people})["path"].(string)
			dest, old, destIDs := backupFixture(t)
			dest.pickZIP = func(string) (string, error) { return path, nil }
			preview := backupCall(t, dest, backupRequest{Action: "inspect"})
			info := preview["info"].(*backupInfo)
			if info.Pictures != tc.count {
				t.Fatal(info)
			}
			if tc.scope != "all" && (info.Works != len(tc.works) || info.People != len(tc.people) || info.doc["workspaceName"] != nil) {
				t.Fatal(info)
			}
			result := backupCall(t, dest, backupRequest{Action: "restore", Token: preview["token"].(string)})
			safety, err := readBackup(ctx, result["safety"].(string), "", nil)
			if err != nil {
				t.Fatal(err)
			}
			saved, _ := json.Marshal(safety.doc)
			if !bytes.Equal(saved, old) {
				t.Fatal("safety copy differs")
			}
			restored, _ := dest.snapshot()
			if tc.scope == "all" && !bytes.Equal(data, restored) {
				t.Fatal("round trip differs")
			}
			doc, names, err := parseLibrary(restored, "all")
			if err != nil || len(records(doc, "works")) != 2 || len(records(doc, "people")) != 1 {
				t.Fatal("lost or duplicated records")
			}
			for _, name := range names {
				if _, err = dest.app.readArt(name); err != nil {
					t.Fatal(err)
				}
			}
			if tc.scope == "people" && (!bytes.Contains(restored, []byte(destIDs[1])) || !bytes.Contains(restored, []byte(ids[3]))) {
				t.Fatal("incorrect people merge")
			}
			if len(tc.people) == 0 && tc.scope == "works" && (!bytes.Contains(restored, []byte(destIDs[3])) || !bytes.Contains(restored, []byte(ids[1]))) {
				t.Fatal("incorrect work merge")
			}
			if _, err = dest.request(ctx, `{"action":"restore","token":"`+preview["token"].(string)+`"}`); err == nil {
				t.Fatal("token reused")
			}
		})
	}
}

func TestBackupRejectChanges(t *testing.T) {
	m, data, ids := backupFixture(t)
	ctx := context.Background()
	path := backupCall(t, m, backupRequest{Action: "create", Scope: "all"})["path"].(string)
	for _, change := range []string{"../outside.png", "extra.txt", "duplicate", "missing", "tampered"} {
		t.Run(change, func(t *testing.T) {
			r, err := zip.OpenReader(path)
			if err != nil {
				t.Fatal(err)
			}
			defer r.Close()
			var b bytes.Buffer
			z := zip.NewWriter(&b)
			for _, f := range r.File {
				if f.Name == ids[0]+".png" && change == "missing" {
					continue
				}
				if f.Name == ids[0]+".png" && change == "tampered" {
					w, _ := z.Create(f.Name)
					w.Write(backupPNG(t, 99))
					continue
				}
				if err = z.Copy(f); err != nil {
					t.Fatal(err)
				}
			}
			switch change {
			case "duplicate":
				z.Create(libraryFile)
			case "extra.txt", "../outside.png":
				z.Create(change)
			}
			if err = z.Close(); err != nil {
				t.Fatal(err)
			}
			bad := filepath.Join(t.TempDir(), "bad.zip")
			if err = writeFile(bad, b.Bytes()); err != nil {
				t.Fatal(err)
			}
			if _, err = readBackup(ctx, bad, "", nil); err == nil {
				t.Fatal("unexpectedly verified")
			}
		})
	}
	m.pickZIP = func(string) (string, error) { return path, nil }
	preview := backupCall(t, m, backupRequest{Action: "inspect"})
	another := backupCall(t, m, backupRequest{Action: "create", Scope: "people", PersonIDs: []string{"p1"}})["path"].(string)
	replacement, _ := os.ReadFile(another)
	if err := writeFile(path, replacement); err != nil {
		t.Fatal(err)
	}
	if _, err := m.request(ctx, `{"action":"restore","token":"`+preview["token"].(string)+`"}`); err == nil {
		t.Fatal("accepted swapped archive")
	}
	if now, _ := m.snapshot(); !bytes.Equal(now, data) {
		t.Fatal("overwrote current library")
	}
}

func TestBackupScheduleAndFailure(t *testing.T) {
	m, data, ids := backupFixture(t)
	ctx := context.Background()
	folder := t.TempDir()
	m.pickFolder = func(string) (string, error) { return folder, nil }
	if _, err := m.request(ctx, `{"action":"folder"}`); err != nil {
		t.Fatal(err)
	}
	if _, err := m.request(ctx, `{"action":"schedule","hours":24}`); err != nil {
		t.Fatal(err)
	}
	restart := &backupManager{app: m.app}
	s, err := restart.settings()
	if err != nil || s.Hours != 24 || s.Folder != folder || s.LastFile == "" {
		t.Fatal(err, s)
	}
	first := s.LastFile
	now := time.Now()
	restart.auto(ctx, now.Add(26*time.Hour), &s)
	if first != s.LastFile {
		t.Fatal("unchanged data backed up twice")
	}
	if err = writeFile(filepath.Join(m.app.dir, libraryFile), bytes.ReplaceAll(data, []byte("공방"), []byte("새 이름"))); err != nil {
		t.Fatal(err)
	}
	restart.auto(ctx, now.Add(time.Hour), &s)
	if first != s.LastFile {
		t.Fatal("ran early")
	}
	restart.auto(ctx, now.Add(26*time.Hour), &s)
	if first == s.LastFile {
		t.Fatal("missed scheduled backup")
	}
	if err = os.Remove(filepath.Join(m.app.dir, ids[1]+".png")); err != nil {
		t.Fatal(err)
	}
	if _, err = m.app.createBackup(ctx, folder, "all", "all", data); err == nil {
		t.Fatal("missing PNG accepted")
	}
	entries, _ := os.ReadDir(folder)
	if len(entries) != 2 {
		t.Fatalf("failed backup left files: %v", entries)
	}
	for _, entry := range entries {
		if !strings.HasSuffix(entry.Name(), ".zip") {
			t.Fatal("temporary file left")
		}
	}
}

func TestBackupMissingAndConflictingImages(t *testing.T) {
	m, _, ids := backupFixture(t)
	path := backupCall(t, m, backupRequest{Action: "create", Scope: "all"})["path"].(string)
	m.pickZIP = func(string) (string, error) { return path, nil }
	preview := backupCall(t, m, backupRequest{Action: "inspect"})
	if err := os.Remove(filepath.Join(m.app.dir, ids[0]+".png")); err != nil {
		t.Fatal(err)
	}
	conflict := backupPNG(t, 254)
	if err := writeFile(filepath.Join(m.app.dir, ids[1]+".png"), conflict); err != nil {
		t.Fatal(err)
	}
	backupCall(t, m, backupRequest{Action: "restore", Token: preview["token"].(string)})
	if old, err := m.app.readArt(ids[1]); err != nil || !bytes.Equal(old, conflict) {
		t.Fatal("overwritten PNG")
	}
	data, _ := m.snapshot()
	_, names, err := parseLibrary(data, "all")
	if err != nil || len(names) != 5 {
		t.Fatal(err, names)
	}
	if bytes.Contains(data, []byte(ids[1])) {
		t.Fatal("failed to remap colliding IDs")
	}
	for _, name := range names {
		if _, err := m.app.readArt(name); err != nil {
			t.Fatal(err)
		}
	}
}
