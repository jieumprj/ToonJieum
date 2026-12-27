package main

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestUpgradeFolder(t *testing.T) {
	for _, marker := range []string{"library.json", "codex", "WebView2"} {
		t.Run(marker, func(t *testing.T) {
			dir := t.TempDir()
			before, after := filepath.Join(dir, previousFolder), filepath.Join(dir, appFolder)
			if err := upgradeFolder(dir, marker); err != nil {
				t.Fatal(err)
			}
			if err := os.Mkdir(before, 0700); err != nil {
				t.Fatal(err)
			}
			if err := upgradeFolder(dir, marker); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(before, marker), []byte("original"), 0600); err != nil {
				t.Fatal(err)
			}
			if err := upgradeFolder(dir, marker); err != nil {
				t.Fatal(err)
			}
			if _, err := os.Stat(before); !os.IsNotExist(err) {
				t.Fatal("old path still present")
			}
			if err := os.Mkdir(before, 0700); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(before, marker), []byte("different"), 0600); err != nil {
				t.Fatal(err)
			}
			if err := upgradeFolder(dir, marker); err != nil {
				t.Fatal(err)
			}
			for path, want := range map[string]string{before: "different", after: "original"} {
				got, err := os.ReadFile(filepath.Join(path, marker))
				if err != nil || string(got) != want {
					t.Fatal(path, err)
				}
			}
		})
	}
}

func TestWorkspaceNameMigration(t *testing.T) {
	for _, name := range []string{previousDisplayName, previousFolder, "내 작업실"} {
		orig, err := json.Marshal(M{"workspaceName": name, "works": []M{{"story": previousDisplayName}}, "people": []M{{"name": previousFolder}}})
		if err != nil {
			t.Fatal(err)
		}
		result := updatedWorkspaceName(orig)
		if name == "내 작업실" && !bytes.Equal(result, orig) {
			t.Fatal("changed custom name")
		}
		var contents map[string]json.RawMessage
		if err := json.Unmarshal(result, &contents); err != nil {
			t.Fatal(err)
		}
		if (contents["workspaceName"] != nil) != (name == "내 작업실") || !bytes.Contains(contents["works"], []byte(previousDisplayName)) || !bytes.Contains(contents["people"], []byte(previousFolder)) {
			t.Fatal(string(result))
		}
	}
}
