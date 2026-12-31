package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/png"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDesktopLibrary(t *testing.T) {
	d := Desktop{app: &app{dir: t.TempDir()}, root: context.Background()}
	original := `{"workspaceName":"달빛","works":[{"title":"첫 글","story":"밤"}],"people":[{"draft":{"name":"달"}}]}`
	path := filepath.Join(d.app.dir, "library.json")
	if err := os.WriteFile(path, []byte(original), 0600); err != nil {
		t.Fatal(err)
	}
	loaded, err := d.Request("1", "load", "{}")
	if err != nil || string(loaded.(M)["data"].(json.RawMessage)) != original {
		t.Fatal("previous library", err)
	}
	if _, err = d.Request("2", "save", `{"data":`+original+"}"); err != nil {
		t.Fatal(err)
	}
	if _, err = d.Request("3", "save", `{"data":{"works":[]}}`); err == nil {
		t.Fatal("empty replacement")
	}
	if value, err := os.ReadFile(path); err != nil || string(value) != original {
		t.Fatal("library changed")
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	d.calls.Store("test", cancel)
	d.Cancel("unknown")
	if ctx.Err() != nil {
		t.Fatal("unrelated request cancelled")
	}
	d.Cancel("test")
	if ctx.Err() != context.Canceled {
		t.Fatal("cancel ignored")
	}
	count := 0
	d.quit = func(bool) { count++ }
	d.Ready()
	d.FinishClose(false)
	d.FinishClose(false)
	if !d.ready.Load() || count != 1 {
		t.Fatal("close")
	}
}

func TestDesktopFiles(t *testing.T) {
	var img bytes.Buffer
	if err := png.Encode(&img, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	d := Desktop{app: &app{dir: t.TempDir()}, root: context.Background()}
	content := base64.StdEncoding.EncodeToString(img.Bytes())
	key, err := d.Request("1", "import", `{"image":"`+content+`"}`)
	if err != nil {
		t.Fatal(err)
	}
	for _, path := range []string{"/art/" + key.(string), "/art/library.json", "/art/../library.json", "/api/load", "/art/"} {
		w := httptest.NewRecorder()
		d.app.artwork(w, httptest.NewRequest("GET", "http://wails.localhost"+path, nil))
		if path == "/art/"+key.(string) {
			if w.Code != 200 || !bytes.Equal(img.Bytes(), w.Body.Bytes()) {
				t.Fatal("picture")
			}
		} else if w.Code != 404 {
			t.Fatal(path)
		}
	}
	folder := t.TempDir()
	d.chooseFile = func(name, ext string) (string, error) { return filepath.Join(folder, name), nil }
	for name, raw := range map[string][]byte{"웹툰.png": img.Bytes(), "글.txt": []byte("\ufeff제목\n본문")} {
		ok, err := d.Export(name, base64.StdEncoding.EncodeToString(raw))
		got, e := os.ReadFile(filepath.Join(folder, name))
		if !ok || err != nil || e != nil || !bytes.Equal(got, raw) {
			t.Fatal("export", err, e)
		}
	}
	d.chooseFile = func(string, string) (string, error) { return "", nil }
	if ok, err := d.Export("취소.png", content); ok || err != nil {
		t.Fatal("export cancelled", err)
	}
	for _, name := range []string{"../bad.png", "bad.exe", "C:\\bad.png"} {
		if _, err := d.Export(name, content); err == nil {
			t.Fatal(name)
		}
	}
	if _, err := d.Export("empty.png", ""); err == nil {
		t.Fatal("invalid png")
	}
	d.chooseFile = func(string, string) (string, error) { return filepath.Join(folder, "wrong.exe"), nil }
	if _, err := d.Export("export.png", content); err == nil {
		t.Fatal("changed extension")
	}
}

func TestDevicePrompt(t *testing.T) {
	for _, address := range []string{"https://auth.openai.com/codex/device", "https://other.invalid/", "https://auth.openai.com@other.invalid/"} {
		var out bytes.Buffer
		input := `{"id":1,"result":{"type":"chatgptDeviceCode","verificationUrl":"` + address + `","userCode":"EXAMPLE","loginId":"a"}}
{"method":"account/login/completed","params":{"loginId":"a","success":true}}`
		s := session{send: json.NewEncoder(&out), scan: bufio.NewScanner(strings.NewReader(input))}
		var shown loginChallenge
		err := s.login(false, func(ch loginChallenge) { shown = ch })
		if strings.Contains(address, "invalid") {
			if err == nil || shown.URL != "" {
				t.Fatal("unverified login")
			}
		} else if err != nil || shown.Code != "EXAMPLE" || shown.URL != address || !strings.Contains(out.String(), "chatgptDeviceCode") {
			t.Fatal(err, shown)
		}
	}
}
