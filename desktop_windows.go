package main

import (
	"context"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"
	win "golang.org/x/sys/windows"
)

func runDesktop(a *app) error {
	ui, err := fs.Sub(assets, "web")
	if err != nil {
		return err
	}
	cache, err := os.UserCacheDir()
	if err != nil {
		return err
	}
	root, stop := context.WithCancel(context.Background())
	defer stop()
	d := &Desktop{app: a, root: root}
	// OnStartup runs in its own goroutine. Publish the runtime context once.
	started := make(chan struct{})
	var ctx context.Context
	d.onLogin = func(c loginChallenge) { <-started; runtime.EventsEmit(ctx, "toonjieum:login", c) }
	d.onArt = func(key, stage string) {
		<-started
		runtime.EventsEmit(ctx, "toonjieum:art", M{"key": key, "stage": stage})
	}
	documents, err := win.KnownFolderPath(win.FOLDERID_Documents, 0)
	if err != nil || documents == "" {
		home, e := os.UserHomeDir()
		if e != nil {
			return e
		}
		documents = filepath.Join(home, "Documents")
	}
	d.backups = &backupManager{app: a, defaultFolder: filepath.Join(documents, "ToonJieum Backups"),
		pickFolder: func(start string) (string, error) {
			<-started
			return runtime.OpenDirectoryDialog(ctx, runtime.OpenDialogOptions{Title: "백업 폴더 선택", DefaultDirectory: start, CanCreateDirectories: true})
		},
		pickZIP: func(start string) (string, error) {
			<-started
			return runtime.OpenFileDialog(ctx, runtime.OpenDialogOptions{Title: "툰지음 백업 검사", DefaultDirectory: start, Filters: []runtime.FileFilter{{DisplayName: "툰지음 백업 (*.zip)", Pattern: "*.zip"}}})
		},
		notify: func(message string) { <-started; runtime.EventsEmit(ctx, "toonjieum:backup", message) },
	}
	backupDone := make(chan struct{})
	updates := make(chan *pendingUpdate, 1)
	d.onReady = func() {
		go d.backups.run(root, backupDone)
		go func() {
			<-started
			updates <- checkUpdates(root, func(event M) { runtime.EventsEmit(ctx, "toonjieum:update", event) })
		}()
	}
	d.quit = func(restart bool) {
		<-started
		stop()
		if d.ready.Load() {
			<-backupDone
			if u := <-updates; u != nil {
				if err := u.start(restart); err != nil {
					os.RemoveAll(u.stage)
					showError("업데이트 도구를 시작하지 못해 기존 버전을 유지했어요. 다시 실행해 주세요.")
				}
			}
		}
		runtime.Quit(ctx)
	}
	d.chooseImage = func() (string, error) {
		<-started
		return runtime.OpenFileDialog(ctx, runtime.OpenDialogOptions{
			Title: "참고 사진 선택",
			Filters: []runtime.FileFilter{
				{DisplayName: "사진 (JPG, PNG, WebP)", Pattern: "*.jpg;*.jpeg;*.png;*.webp"},
			},
		})
	}
	d.chooseFile = func(name, ext string) (string, error) {
		<-started
		label := "PNG 이미지 (*.png)"
		if ext == ".txt" {
			label = "텍스트 문서 (*.txt)"
		}
		return runtime.SaveFileDialog(ctx, runtime.SaveDialogOptions{
			Title: "다른 이름으로 저장", DefaultFilename: name, Filters: []runtime.FileFilter{{DisplayName: label, Pattern: "*" + ext}},
		})
	}
	messages := windows.DefaultMessages()
	messages.InstallationRequired = "툰지음 화면을 표시하려면 Microsoft WebView2가 필요해요. 확인을 누르면 인터넷을 통해 설치합니다."
	messages.UpdateRequired = "Microsoft WebView2 업데이트가 필요해요. 확인을 누르면 업데이트합니다."
	messages.MissingRequirements = "툰지음 · WebView2 설치"
	messages.Webview2NotInstalled = "WebView2 설치 후 툰지음을 다시 실행해 주세요."
	messages.FailedToInstall = "WebView2 설치에 실패했어요. 인터넷 연결과 설치 권한을 확인해 주세요."
	messages.WebView2ProcessCrash = "화면 표시가 중단됐어요. 툰지음을 다시 실행해 주세요."
	return wails.Run(&options.App{
		Title: "툰지음 · 시나리오 작업실", Width: 1480, Height: 960, MinWidth: 720, MinHeight: 540,
		BackgroundColour: options.NewRGB(244, 245, 250),
		AssetServer: &assetserver.Options{Assets: ui, Handler: http.HandlerFunc(a.artwork), Middleware: func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.Header().Set("Content-Security-Policy", contentPolicy)
				w.Header().Set("X-Content-Type-Options", "nosniff")
				w.Header().Set("Cache-Control", "no-store")
				next.ServeHTTP(w, r)
			})
		}},
		Bind:      []interface{}{d},
		OnStartup: func(c context.Context) { ctx = c; close(started) },
		OnBeforeClose: func(c context.Context) bool {
			if !d.ready.Load() || d.exiting.Load() {
				return false
			}
			runtime.EventsEmit(c, "toonjieum:closing")
			return true
		},
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: "04a9aab8-4e0d-4414-97a1-d4114a4370ec",
			OnSecondInstanceLaunch: func(options.SecondInstanceData) {
				<-started
				runtime.WindowUnminimise(ctx)
				runtime.WindowShow(ctx)
			},
		},
		DragAndDrop: &options.DragAndDrop{DisableWebViewDrop: true},
		Windows: &windows.Options{
			WebviewUserDataPath: filepath.Join(cache, appFolder, "WebView2"),
			WindowClassName:     "ToonJieumDesktop", Theme: windows.Light,
			IsZoomControlEnabled: true, Messages: messages,
		},
	})
}
