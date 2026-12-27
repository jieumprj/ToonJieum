package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

const appFolder = "ToonJieum"

// Previous releases used the same folder name for roaming and local data.
// Rename the whole directory within its parent, without duplicating credentials
// or merging an older profile into a newer one.
const previousFolder = "Cutnote"
const previousDisplayName = "컷노트"

func upgradeFolder(base string, markers ...string) error {
	old, next := filepath.Join(base, previousFolder), filepath.Join(base, appFolder)
	if _, err := os.Lstat(next); err == nil {
		return nil
	} else if !os.IsNotExist(err) {
		return err
	}
	info, err := os.Lstat(old)
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	if !info.IsDir() {
		return nil
	}
	for _, name := range markers {
		if _, err = os.Lstat(filepath.Join(old, name)); os.IsNotExist(err) {
			continue
		} else if err != nil {
			return err
		}
		if err = os.Rename(old, next); err != nil {
			return fmt.Errorf("이전 버전의 데이터 폴더 이름을 변경하지 못했어요. 이전 앱을 종료한 뒤 툰지음을 다시 실행해 주세요. %w", err)
		}
		break
	}
	return nil
}

// Older versions saved the default explicitly when the user chose Reset.
// Leave story text, titles, history and custom workspace names intact.
func updatedWorkspaceName(data []byte) json.RawMessage {
	var doc map[string]json.RawMessage
	var name string
	if json.Unmarshal(data, &doc) != nil || json.Unmarshal(doc["workspaceName"], &name) != nil ||
		(name != previousDisplayName && !strings.EqualFold(name, previousFolder)) {
		return data
	}
	delete(doc, "workspaceName")
	updated, err := json.Marshal(doc)
	if err != nil {
		return data
	}
	return updated
}
