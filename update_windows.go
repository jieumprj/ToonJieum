package main

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"

	"golang.org/x/sys/windows"
)

const updateWorker = "--apply-update"
const helperName = "apply.exe"

var stageName = regexp.MustCompile(`^\.toonjieum-update-[0-9]+$`)

type pendingUpdate struct {
	stage string
	plan  *updatePlan
}

func checkUpdates(ctx context.Context, notify func(M)) *pendingUpdate {
	exe, err := os.Executable()
	if err != nil || !strings.EqualFold(filepath.Base(exe), appFile) {
		return nil
	}
	base := filepath.Dir(exe)
	// A running Windows helper cannot remove its own executable. Clean up
	// only finished helpers, never a directory containing a backup.
	entries, _ := os.ReadDir(base)
	for _, e := range entries {
		if e.IsDir() && stageName.MatchString(e.Name()) {
			dir := filepath.Join(base, e.Name())
			if files, err := os.ReadDir(dir); err == nil && len(files) == 1 && files[0].Name() == helperName {
				if os.Remove(filepath.Join(dir, helperName)) == nil {
					os.Remove(dir)
				}
			}
		}
	}
	p, err := latestPackage(ctx, strings.TrimSpace(appVersion), runtime.GOARCH)
	if err != nil || p == nil {
		return nil
	}
	event := func(state string, pct int) {
		if ctx.Err() == nil {
			notify(M{"state": state, "version": p.version, "percent": pct})
		}
	}
	event("downloading", 0)
	stage, plan, err := p.prepare(ctx, base, runtime.GOARCH, func(pct int) { event("downloading", pct) })
	if err != nil {
		event("failed", 0)
		return nil
	}
	if err = copyHelper(ctx, exe, stage); err != nil || ctx.Err() != nil {
		os.RemoveAll(stage)
		event("failed", 0)
		return nil
	}
	event("ready", 100)
	return &pendingUpdate{stage, plan}
}

func copyHelper(ctx context.Context, exe, stage string) error {
	f, err := os.Open(exe)
	if err != nil {
		return err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return err
	}
	_, err = writeUpdateFile(ctx, filepath.Join(stage, helperName), f, info.Size())
	return err
}

func (u *pendingUpdate) start(restart bool) error {
	u.plan.Restart = restart
	data, err := json.Marshal(u.plan)
	if err != nil {
		return err
	}
	cmd := exec.Command(filepath.Join(u.stage, helperName), updateWorker, string(data))
	hideConsole(cmd)
	if err = cmd.Start(); err != nil {
		return err
	}
	cmd.Process.Release()
	return nil
}

// This entry point runs only in the private copy of the current program.
// Derive both directories from its location, never from the WebView or API.
func applyUpdate(data string) {
	exe, err := os.Executable()
	stage := filepath.Dir(exe)
	base := filepath.Dir(stage)
	var p updatePlan
	if err != nil || filepath.Base(exe) != helperName || !stageName.MatchString(filepath.Base(stage)) ||
		json.Unmarshal([]byte(data), &p) != nil || p.Parent <= 0 || len(p.Hashes) != len(packageFiles) {
		return
	}
	cleanup := true
	defer func() {
		if cleanup {
			os.RemoveAll(filepath.Join(stage, "next"))
			os.RemoveAll(filepath.Join(stage, "backup"))
		}
	}()
	// Windows keeps executable files and the Wails instance lock open until exit.
	parent, err := windows.OpenProcess(windows.SYNCHRONIZE, false, uint32(p.Parent))
	if err == nil {
		status, waitErr := windows.WaitForSingleObject(parent, 30000)
		windows.CloseHandle(parent)
		if waitErr != nil || status != windows.WAIT_OBJECT_0 {
			return
		}
	} else if !errors.Is(err, windows.ERROR_INVALID_PARAMETER) {
		return
	}
	lock, err := lockUpdate()
	if err != nil {
		return
	}
	defer unlockUpdate(lock)
	launch := func() error {
		cmd := exec.Command(filepath.Join(base, appFile))
		cmd.Dir = base
		if err := cmd.Start(); err != nil {
			return err
		}
		cmd.Process.Release()
		return nil
	}
	if err = p.install(base, filepath.Base(stage), launch); err != nil {
		if errors.Is(err, rollbackFailed) {
			cleanup = false
			showError("업데이트 도중 파일을 복구하지 못했어요. 기존 파일은 다음 위치에 보관했어요.\n" + filepath.Join(stage, "backup"))
		} else {
			showError("업데이트를 적용하지 못해 기존 버전을 유지했어요. 툰지음을 다시 실행해 주세요.")
		}
	}
}

// Serialize a manual launch during the short file replacement window.
func lockUpdate() (windows.Handle, error) {
	runtime.LockOSThread()
	name := windows.StringToUTF16Ptr("Local\\ToonJieum-Update-04a9aab8-4e0d-4414-97a1-d4114a4370ec")
	h, err := windows.CreateMutex(nil, false, name)
	if err == nil || errors.Is(err, windows.ERROR_ALREADY_EXISTS) {
		s, e := windows.WaitForSingleObject(h, uint32(60*time.Second/time.Millisecond))
		if e == nil && (s == windows.WAIT_OBJECT_0 || s == windows.WAIT_ABANDONED) {
			return h, nil
		}
		windows.CloseHandle(h)
	}
	runtime.UnlockOSThread()
	return 0, errors.New("업데이트가 진행 중이에요. 잠시 후 다시 실행해 주세요.")
}
func unlockUpdate(h windows.Handle) {
	windows.ReleaseMutex(h)
	windows.CloseHandle(h)
	runtime.UnlockOSThread()
}

func prepareLaunch() bool {
	if len(os.Args) == 3 && os.Args[1] == updateWorker {
		applyUpdate(os.Args[2])
		return false
	}
	h, err := lockUpdate()
	if err != nil {
		showError(err.Error())
		return false
	}
	unlockUpdate(h)
	return true
}
