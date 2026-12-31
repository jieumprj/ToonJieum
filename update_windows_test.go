package main

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

// Exercise a real Windows executable lock: a temporary copy of the test
// binary plays the running application and starts the same detached helper.
func TestUpdateWindowsWorker(t *testing.T) {
	if path := os.Getenv("TOONJIEUM_TEST_PLAN"); path != "" {
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		var plan updatePlan
		if err = json.Unmarshal(data, &plan); err != nil {
			t.Fatal(err)
		}
		plan.Parent = os.Getpid()
		u := pendingUpdate{filepath.Dir(path), &plan}
		if err = u.start(false); err != nil {
			t.Fatal(err)
		}
		time.Sleep(250 * time.Millisecond)
		return
	}
	base, stage, plan := updateFixture(t)
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	if err = copyHelper(t.Context(), exe, stage); err != nil {
		t.Fatal(err)
	}
	old := filepath.Join(base, appFile)
	body, err := os.ReadFile(exe)
	if err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(old, body, 0700); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(stage, "plan.json")
	data, _ := json.Marshal(plan)
	if err = os.WriteFile(path, data, 0600); err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(old, "-test.run=^TestUpdateWindowsWorker$")
	cmd.Env = append(os.Environ(), "TOONJIEUM_TEST_PLAN="+path)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("%s: %v", out, err)
	}
	for deadline := time.Now().Add(15 * time.Second); time.Now().Before(deadline); {
		if b, err := os.ReadFile(old); err == nil && string(b) == "new"+appFile {
			if os.Remove(filepath.Join(stage, helperName)) == nil {
				return
			}
		}
		time.Sleep(100 * time.Millisecond)
	}
	t.Fatal("helper did not finish the replacement")
}
