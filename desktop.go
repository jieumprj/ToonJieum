package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"image/png"
	"net/http"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"unicode/utf8"
)

// Desktop is the only object exposed to the bundled UI. A request can cancel
// its own Codex process even when the window is closing.
type Desktop struct {
	app            *app
	backups        *backupManager
	root           context.Context
	calls          sync.Map
	ready, exiting atomic.Bool
	onLogin        func(loginChallenge)
	onArt          func(key, stage string)
	chooseImage    func() (string, error)
	chooseFile     func(string, string) (string, error)
	onReady        func()
	quit           func(bool)
}

func (d *Desktop) Request(key, operation, data string) (any, error) {
	if len(data) > 32<<20 {
		return nil, errors.New("입력 데이터가 너무 커요.")
	}
	ctx, cancel := context.WithCancel(d.root)
	defer cancel()
	if _, loaded := d.calls.LoadOrStore(key, cancel); loaded {
		return nil, errors.New("이미 진행 중인 작업이에요.")
	}
	defer d.calls.Delete(key)
	if operation == "backup" && d.backups != nil {
		return d.backups.request(ctx, data)
	}
	if operation == "pickReference" {
		return d.pickReference(ctx)
	}
	return d.app.execute(ctx, "/api/"+operation, strings.NewReader(data), d.onLogin, func(stage string) {
		if d.onArt != nil && ctx.Err() == nil {
			d.onArt(key, stage)
		}
	})
}
func (d *Desktop) Cancel(key string) {
	if cancel, ok := d.calls.Load(key); ok {
		cancel.(context.CancelFunc)()
	}
}
func (d *Desktop) Ready() {
	if d.ready.CompareAndSwap(false, true) && d.onReady != nil {
		d.onReady()
	}
}
func (d *Desktop) FinishClose(restart bool) {
	if d.exiting.CompareAndSwap(false, true) {
		d.quit(restart)
	}
}

// Paths come only from the native save dialog, never from a script.
func (d *Desktop) Export(filename, encoded string) (bool, error) {
	ext := strings.ToLower(filepath.Ext(filename))
	if (ext != ".png" && ext != ".txt") || strings.ContainsAny(filename, "/\\:*?\"<>|\x00\r\n") || len(encoded) > 96<<20 {
		return false, errors.New("저장할 파일 이름과 형식을 확인해 주세요.")
	}
	data, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil {
		return false, errors.New("저장할 내용을 읽을 수 없어요.")
	}
	if ext == ".png" {
		if _, err = png.DecodeConfig(bytes.NewReader(data)); err != nil {
			return false, errors.New("PNG 그림을 확인해 주세요.")
		}
	} else if !utf8.Valid(data) {
		return false, errors.New("원고 내용을 확인해 주세요.")
	}
	path, err := d.chooseFile(filename, ext)
	if err != nil {
		return false, errors.New("저장 창을 열 수 없어요. 다시 시도해 주세요.")
	}
	if path == "" {
		return false, nil
	}
	if !strings.EqualFold(filepath.Ext(path), ext) {
		return false, errors.New("파일 확장자를 " + ext + "로 지정해 주세요.")
	}
	if err := writeFile(path, data); err != nil {
		return false, errors.New("파일을 저장하지 못했어요. 폴더 권한과 디스크 공간을 확인해 주세요.")
	}
	return true, nil
}

// This handler is invoked in-process by WebView2. Only generated image IDs
// are accepted. Library JSON and authentication files are never served.
func (a *app) artwork(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet || !strings.HasPrefix(r.URL.Path, "/art/") {
		http.NotFound(w, r)
		return
	}
	data, err := a.readArt(strings.TrimPrefix(r.URL.Path, "/art/"))
	if err != nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "image/png")
	w.Write(data)
}

const contentPolicy = "default-src 'self'; img-src 'self' data: blob:; object-src 'none'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
