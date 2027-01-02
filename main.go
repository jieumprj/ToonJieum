package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"image/png"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed VERSION
var appVersion string

//go:embed web/*
var assets embed.FS

type M = map[string]any
type app struct {
	dir      string
	provider client
	busy     atomic.Bool
	guard    sync.Mutex
}

func id() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b)
}

var validID = regexp.MustCompile("^[a-f0-9]{32}$")

func writeFile(path string, data []byte) error {
	temp, err := os.CreateTemp(filepath.Dir(path), "new-*")
	if err != nil {
		return err
	}
	defer os.Remove(temp.Name())
	_, err = temp.Write(data)
	if err == nil {
		err = temp.Sync()
	}
	ce := temp.Close()
	if err != nil {
		return err
	}
	if ce != nil {
		return ce
	}
	return os.Rename(temp.Name(), path)
}
func (a *app) execute(parent context.Context, path string, body io.Reader, loginPrompt func(loginChallenge), report artProgress) (any, error) {
	var in struct {
		Image []byte
		Data  json.RawMessage
		Story string
		artRequest
		Count    int
		Previous string
	}
	if json.NewDecoder(body).Decode(&in) != nil {
		return nil, errors.New("입력 내용을 읽을 수 없어요. 작품 수나 글 길이를 확인해 주세요.")
	}
	a.guard.Lock()
	switch path {
	case "/api/save":
		defer a.guard.Unlock()
		var doc struct{ Works []json.RawMessage }
		if json.Unmarshal(in.Data, &doc) != nil || len(doc.Works) == 0 {
			return nil, errors.New("저장할 원고가 없어요.")
		}
		if writeFile(filepath.Join(a.dir, "library.json"), in.Data) != nil {
			return nil, errors.New("저장할 공간과 폴더 권한을 확인해 주세요.")
		}
		// Only files that this app created and which no saved revision uses.
		entries, _ := os.ReadDir(a.dir)
		library := string(in.Data)
		for _, e := range entries {
			n := strings.TrimSuffix(e.Name(), ".png")
			if strings.HasSuffix(e.Name(), ".png") && validID.MatchString(n) && !strings.Contains(library, n) {
				if info, err := e.Info(); err == nil && time.Since(info.ModTime()) > time.Hour {
					os.Remove(filepath.Join(a.dir, e.Name()))
				}
			}
		}
		return M{"ok": true}, nil
	case "/api/load":
		defer a.guard.Unlock()
		data, err := os.ReadFile(filepath.Join(a.dir, "library.json"))
		if err != nil && !os.IsNotExist(err) || len(data) > 0 && !json.Valid(data) {
			return nil, errors.New("작품 파일을 읽지 못했어요. library.json을 확인해 주세요.")
		}
		return M{"data": updatedWorkspaceName(data)}, nil
	case "/api/import":
		a.guard.Unlock()
		if len(in.Image) > 8<<20 {
			return nil, errors.New("그림이 너무 커요.")
		}
		if _, err := png.DecodeConfig(bytes.NewReader(in.Image)); err != nil {
			return nil, errors.New("가져온 그림을 읽을 수 없어요. 다른 이미지 파일을 선택해 주세요.")
		}
		return a.storeImage(in.Image)
	}
	a.guard.Unlock()
	if !a.busy.CompareAndSwap(false, true) {
		return nil, errors.New("계정 확인 또는 작업이 진행 중이에요. 잠시 후 다시 시도해 주세요.")
	}
	defer a.busy.Store(false)
	provider := a.provider
	timeout := 8 * time.Minute
	if path == "/api/account" || path == "/api/logout" {
		timeout = 20 * time.Second
	}
	ctx, cancel := context.WithTimeout(parent, timeout)
	defer cancel()
	switch path {
	case "/api/account", "/api/login", "/api/loginLink", "/api/logout":
		return provider.auth(ctx, strings.TrimPrefix(path, "/api/"), loginPrompt)
	case "/api/plan", "/api/coach":
		if strings.TrimSpace(in.Story) == "" || len([]rune(in.Story)) > 5000 || !validCount(in.Count) {
			return nil, errors.New("1~5,000자 사이의 원고와 컷 수를 확인해 주세요.")
		}
		if path == "/api/coach" {
			return provider.coach(ctx, in.Story, in.Previous, in.Plan)
		}
		return provider.plan(ctx, in.Story, in.Count, in.Direction)
	case "/api/analyze":
		img, err := a.readArt(in.Reference)
		if err != nil {
			return nil, err
		}
		return provider.analyze(ctx, img)
	case "/api/cast":
		if strings.TrimSpace(in.Story) == "" || len([]rune(in.Story)) > 5000 || in.Count < 1 || in.Count > 4 {
			return nil, errors.New("원고와 인물 수를 확인해 주세요.")
		}
		return provider.cast(ctx, in.Story, in.Count, in.Direction)
	case "/api/draw", "/api/edit", "/api/sheet", "/api/turnaround":
		image, err := a.illustrate(ctx, path, in.artRequest, report)
		if err != nil && ctx.Err() == context.DeadlineExceeded {
			return nil, errors.New("한 장의 응답 대기 시간(8분)을 넘겼어요. 연결 상태를 확인한 뒤 다시 시도해 주세요.")
		}
		return image, err
	}
	return nil, errors.New("알 수 없는 요청입니다.")
}
func (a *app) storeImage(data []byte) (string, error) {
	name := id()
	if writeFile(filepath.Join(a.dir, name+".png"), data) != nil {
		return "", errors.New("생성한 그림을 저장하지 못했어요. 디스크 공간을 확인해 주세요.")
	}
	return name, nil
}
func run() error {
	dir := os.Getenv("TOONJIEUM_DIR")
	if dir == "" {
		base, err := os.UserConfigDir()
		if err != nil {
			return err
		}
		if runtime.GOOS == "windows" {
			if err = upgradeFolder(base, "library.json"); err != nil {
				return err
			}
		}
		dir = filepath.Join(base, appFolder)
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	cache, err := os.UserCacheDir()
	if err != nil {
		return err
	}
	if runtime.GOOS == "windows" {
		if err = upgradeFolder(cache, "codex", "WebView2"); err != nil {
			return err
		}
	}
	return runDesktop(&app{dir: dir, provider: localClient(filepath.Join(cache, appFolder))})
}
func main() {
	// Run the short-lived decoder before opening the workspace or single-instance lock.
	if len(os.Args) == 2 && os.Args[1] == referenceWorker {
		os.Exit(convertReference(os.Stdin, os.Stdout))
	}
	if !prepareLaunch() {
		return
	}
	if err := run(); err != nil {
		showError(err.Error())
	}
}
