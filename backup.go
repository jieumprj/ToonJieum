package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type backupRequest struct {
	Action, Scope, Token string
	WorkIDs, PersonIDs   []string
	Hours                int
}
type backupSettings struct {
	Folder   string `json:"folder"`
	Hours    int    `json:"hours"`
	LastAuto string `json:"lastAuto"`
	LastFile string `json:"lastFile"`
	Hash     string `json:"hash"`
	Failure  string `json:"failure"`
}
type backupManager struct {
	app                      *app
	defaultFolder            string
	pickFolder, pickZIP      func(string) (string, error)
	notify                   func(string)
	mu                       sync.Mutex
	path, token, fingerprint string
}

func (m *backupManager) settings() (backupSettings, error) {
	var s backupSettings
	b, err := os.ReadFile(filepath.Join(m.app.dir, "backup-settings.json"))
	if !os.IsNotExist(err) && (err != nil || json.Unmarshal(b, &s) != nil) {
		return s, errors.New("백업 설정을 읽지 못했어요. backup-settings.json 파일을 확인해 주세요.")
	}
	if s.Folder == "" {
		s.Folder = m.defaultFolder
	}
	return s, nil
}
func (m *backupManager) saveSettings(s backupSettings) error {
	data, _ := json.Marshal(s)
	if writeFile(filepath.Join(m.app.dir, "backup-settings.json"), data) != nil {
		return errors.New("백업 설정을 저장하지 못했어요.")
	}
	return nil
}
func (m *backupManager) snapshot() ([]byte, error) {
	m.app.guard.Lock()
	defer m.app.guard.Unlock()
	return os.ReadFile(filepath.Join(m.app.dir, libraryFile))
}

func (m *backupManager) request(ctx context.Context, raw string) (any, error) {
	var r backupRequest
	if json.Unmarshal([]byte(raw), &r) != nil {
		return nil, invalidBackup
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	s, err := m.settings()
	if err != nil {
		return nil, err
	}
	switch r.Action {
	case "status":
		return s, nil
	case "folder", "inspect":
		pick := m.pickFolder
		if r.Action == "inspect" {
			pick = m.pickZIP
			m.token = ""
		}
		start := ""
		if fi, err := os.Stat(s.Folder); err == nil && fi.IsDir() {
			start = s.Folder
		}
		path, err := pick(start)
		if err != nil {
			return nil, errors.New("파일 선택 창을 열 수 없어요. 다시 시도해 주세요.")
		}
		if path == "" {
			return M{"cancelled": true}, nil
		}
		if r.Action == "folder" {
			if path != s.Folder {
				s = backupSettings{Folder: path, Hours: s.Hours}
			}
			return s, m.saveSettings(s)
		}
		info, err := readBackup(ctx, path, "", nil)
		if err != nil {
			return nil, err
		}
		m.path, m.token, m.fingerprint = path, id(), info.fingerprint
		return M{"file": filepath.Base(path), "info": info, "token": m.token}, nil
	case "schedule":
		switch r.Hours {
		case 0, 1, 24, 168:
		default:
			return nil, errors.New("백업 주기를 다시 선택해 주세요.")
		}
		s.Hours = r.Hours
		s.Failure = ""
		if err = m.saveSettings(s); err != nil {
			return nil, err
		}
		m.auto(ctx, time.Now(), &s)
		return s, nil
	case "create":
		data, err := m.snapshot()
		if err != nil {
			return nil, errors.New("저장한 작업실을 읽지 못했어요.")
		}
		data, err = subset(data, r)
		if err != nil {
			return nil, err
		}
		path, err := m.app.createBackup(ctx, s.Folder, r.Scope, r.Scope, data)
		if err != nil {
			return nil, err
		}
		return M{"path": path}, nil
	case "restore":
		if m.token == "" || r.Token != m.token {
			return nil, errors.New("복원할 ZIP을 먼저 검사해 주세요.")
		}
		m.token = ""
		return m.restore(ctx, s.Folder)
	}
	return nil, invalidBackup
}

// Run once at launch and then check due times while the desktop is open.
// A missed interval counts once. Never replace or prune a previous archive.
func (m *backupManager) run(ctx context.Context, done chan struct{}) {
	defer close(done)
	tick := time.NewTicker(time.Minute)
	defer tick.Stop()
	for {
		if m.mu.TryLock() {
			if s, err := m.settings(); err == nil {
				m.auto(ctx, time.Now(), &s)
			}
			m.mu.Unlock()
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}
func (m *backupManager) auto(ctx context.Context, now time.Time, s *backupSettings) {
	if s.Hours != 1 && s.Hours != 24 && s.Hours != 168 {
		return
	}
	last, _ := time.Parse(time.RFC3339, s.LastAuto)
	if now.Before(last.Add(time.Duration(s.Hours) * time.Hour)) {
		return
	}
	data, err := m.snapshot()
	if os.IsNotExist(err) {
		return
	}
	hash := digest(data)
	if err == nil && hash == s.Hash {
		if _, e := os.Stat(s.LastFile); e == nil && s.Failure == "" {
			return
		}
	}
	var path string
	if err == nil {
		path, err = m.app.createBackup(ctx, s.Folder, "auto", "all", data)
	}
	if ctx.Err() != nil {
		return
	}
	old := s.Failure
	if err == nil {
		s.Hash, s.LastFile, s.LastAuto, s.Failure = hash, path, now.Format(time.RFC3339), ""
	} else {
		s.Failure = "자동 백업에 실패했어요. 원본 자료와 백업 폴더를 확인해 주세요."
	}
	if old == s.Failure && err != nil {
		return
	}
	if err = m.saveSettings(*s); err != nil {
		s.Failure = err.Error()
	}
	if s.Failure != "" && m.notify != nil {
		m.notify(s.Failure)
	}
}

func mergeRecords(current, restored M, key string) {
	items := records(current, key)
	index := map[string]int{}
	for i, item := range items {
		index[str(item.(M), "id")] = i
	}
	for _, item := range records(restored, key) {
		if i, found := index[str(item.(M), "id")]; found {
			items[i] = item
		} else {
			items = append(items, item)
		}
	}
	current[key] = items
}

// Commit the library last. Never overwrite an image that an old revision may
// still use, even if another computer has the same ID with different bytes.
func (m *backupManager) restore(ctx context.Context, folder string) (any, error) {
	a := m.app
	a.guard.Lock()
	defer a.guard.Unlock()
	library := filepath.Join(a.dir, libraryFile)
	old, err := os.ReadFile(library)
	if err != nil {
		return nil, errors.New("현재 작업실을 읽지 못해 복원을 중단했어요.")
	}
	current, _, err := parseLibrary(old, "all")
	if err != nil {
		return nil, err
	}
	// Stage only new files first. This can also repair missing PNGs in the
	// current workspace when the same IDs are present in the selected ZIP.
	added := []string{}
	defer func() {
		for _, path := range added {
			os.Remove(path)
		}
	}()
	remap := map[string]string{}
	info, err := readBackup(ctx, m.path, m.fingerprint, func(name string, b []byte) error {
		path := filepath.Join(a.dir, name+".png")
		if _, err := os.Lstat(path); err == nil {
			if existing, e := a.readArt(name); e == nil && bytes.Equal(b, existing) {
				return nil
			}
			next := id()
			remap[name] = next
			path = filepath.Join(a.dir, next+".png")
		} else if !os.IsNotExist(err) {
			return backupIO
		}
		if writeFile(path, b) != nil {
			return backupIO
		}
		added = append(added, path)
		return nil
	})
	if err != nil {
		return nil, err
	}
	doc := info.doc
	if err = visitPictures(doc, 0, func(name string) string {
		if next, ok := remap[name]; ok {
			return next
		}
		return name
	}); err != nil {
		return nil, err
	}
	if info.Scope != "all" {
		mergeRecords(current, doc, "works")
		mergeRecords(current, doc, "people")
		if info.Scope == "works" {
			current["active"] = doc["active"]
		}
		doc = current
	}
	names := map[string]bool{}
	for _, p := range records(doc, "people") {
		active, _ := p.(M)["active"].(M)
		name := strings.ToLower(strings.Join(strings.Fields(str(active, "name")), " "))
		if name != "" && names[name] {
			return nil, errors.New("이름이 같은 다른 인물이 있어요. 내 인물에서 이름을 변경한 뒤 다시 복원해 주세요.")
		}
		names[name] = true
	}
	data, err := json.Marshal(doc)
	if err != nil || len(data) > maxLibrary {
		return nil, errors.New("복원 후 작업실 용량이 너무 커요. 항목 수를 줄여 주세요.")
	}
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	safety, err := a.createBackup(ctx, folder, "before-restore", "all", old)
	if err != nil {
		return nil, errors.New("복원 전 전체 백업을 만들지 못해 중단했어요. " + err.Error())
	}
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if writeFile(library, data) != nil {
		return nil, backupIO
	}
	added = nil
	return M{"safety": safety}, nil
}
