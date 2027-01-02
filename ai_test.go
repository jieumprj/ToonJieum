package main

import (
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
	"time"
)

func TestOfficialLocalCodex(t *testing.T) {
	binary := os.Getenv("TEST_CODEX")
	if binary == "" {
		t.Skip("pass TEST_CODEX to check a local CLI without logging in")
	}
	c := client{t.TempDir(), binary}
	ctx, cancel := context.WithTimeout(context.Background(), 35*time.Second)
	defer cancel()
	s, err := c.open(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer s.close()
	a, err := s.account()
	if err != nil || a.Type != "" {
		t.Fatal("isolated account", err)
	}
	_, id, err := s.beginLogin()
	if err != nil {
		t.Fatal(err)
	}
	if err := s.call("account/login/cancel", M{"loginId": id}, nil); err != nil {
		t.Fatal(err)
	}
	for _, drawing := range []bool{true, false} {
		var tInfo struct{ Thread struct{ ID string } }
		if err := s.call("thread/start", s.threadParams("Local test without inference.", drawing), &tInfo); err != nil || tInfo.Thread.ID == "" {
			t.Fatal("thread start", err)
		}
	}
	if err := s.call("account/logout", nil, nil); err != nil {
		t.Fatal(err)
	}
}

func TestDrawingRuntimeErrors(t *testing.T) {
	c := client{home: t.TempDir(), binary: filepath.Join(t.TempDir(), executableName("codex"))}
	if _, err := c.turn(context.Background(), "", "", nil, nil, nil); err != hostUnavailable {
		t.Fatal("missing host did not stop drawing before starting Codex", err)
	}
	warning := json.RawMessage(`{"threadId":"t","message":"Code Mode is unavailable because code-mode host is disabled. Code mode will fail closed."}`)
	o := output{thread: "t", drawing: true}
	if err := o.event("warning", warning); err != hostUnavailable {
		t.Fatal("host warning", err)
	}
	if err := o.event("warning", []byte(`{"threadId":"t","message":"unrelated"}`)); err != nil {
		t.Fatal(err)
	}
	o.drawing = false
	if err := o.event("warning", warning); err != nil {
		t.Fatal("text turn", err)
	}
	for _, test := range []struct {
		input item
		want  error
	}{
		{item{}, imageMissing},
		{item{Status: "failed"}, imageFailed},
		{item{Result: "broken PNG"}, imageUnreadable},
		{item{Status: "failed", Failure: json.RawMessage(`{"type":"usageLimitExceeded"}`)}, usageLimit},
	} {
		if _, err := c.imageData(test.input); err != test.want {
			t.Fatalf("got %v, want %v", err, test.want)
		}
	}
}

func TestWorkflow(t *testing.T) {
	var buf bytes.Buffer
	png.Encode(&buf, image.NewRGBA(image.Rect(0, 0, 2, 2)))
	c := client{home: t.TempDir()}
	o := output{thread: "t"}
	for _, str := range []string{`{"threadId":"t","item":{"type":"agentMessage","text":"ok"}}`, `{"threadId":"t","item":{"type":"imageGeneration","result":"` + base64.StdEncoding.EncodeToString(buf.Bytes()) + `"}}`} {
		if err := o.event("item/completed", []byte(str)); err != nil {
			t.Fatal(err)
		}
	}
	if err := o.event("turn/completed", []byte(`{"threadId":"t","turn":{"status":"completed","items":[{"type":"imageGeneration","status":"completed"}]}}`)); err != nil || !o.done || o.text != "ok" {
		t.Fatal(err)
	}
	if data, err := c.imageData(o.image); err != nil || !bytes.Equal(data, buf.Bytes()) {
		t.Fatal(err)
	}
	dir := filepath.Join(c.home, "generated_images")
	os.Mkdir(dir, 0700)
	p := filepath.Join(dir, "a.png")
	os.WriteFile(p, buf.Bytes(), 0600)
	if _, err := c.imageData(item{SavedPath: p}); err != nil {
		t.Fatal(err)
	}
	if _, err := c.imageData(item{SavedPath: p, Result: "broken base64"}); err != nil {
		t.Fatal("fallback to generated file", err)
	}
	outside := filepath.Join(c.home, "outside.png")
	os.WriteFile(outside, buf.Bytes(), 0600)
	if _, err := c.imageData(item{SavedPath: outside}); err == nil {
		t.Fatal("outside file read")
	}
	if _, err := c.imageData(item{Failure: json.RawMessage(`{"type":"usageLimitExceeded"}`)}); err != usageLimit {
		t.Fatal(err)
	}
	t.Setenv("OPENAI_API_KEY", "forbidden")
	t.Setenv("CODEX_API_KEY", "forbidden")
	if strings.Contains(strings.Join(cleanEnv(c.home), "\n"), "=forbidden") {
		t.Fatal("key inherited")
	}
}
func TestSessionAndLibrary(t *testing.T) {
	a := &headless{app: &app{dir: t.TempDir()}, token: id(), host: "127.0.0.1:8080"}
	request := func(path, token, data string) *httptest.ResponseRecorder {
		r := httptest.NewRequest("POST", "http://"+a.host+"/api/"+path, strings.NewReader(data))
		r.Header.Set("Origin", "http://"+a.host)
		r.Header.Set("X-ToonJieum", token)
		w := httptest.NewRecorder()
		a.handler().ServeHTTP(w, r)
		return w
	}
	if request("load", "bad", "{}").Code != 403 {
		t.Fatal("unauthorized read")
	}
	if request("key", a.token, `{"key":"fake-secret-test"}`).Code == 200 {
		t.Fatal("key accepted")
	}
	if request("save", a.token, `{"data":{"works":[{"story":"짧은 글"}]}}`).Code != 200 {
		t.Fatal("save")
	}
	if request("save", a.token, `{"data":{"works":[]}}`).Code == 200 {
		t.Fatal("lost library")
	}
	if request("draw", a.token, `{"plan":{"panels":[{},{}]},"reference":"../file"}`).Code != 400 {
		t.Fatal("unsafe reference")
	}
	b, _ := os.ReadFile(filepath.Join(a.dir, "library.json"))
	resp := request("load", a.token, "{}").Body.String()
	if !strings.Contains(resp, "짧은 글") || strings.Contains(resp+string(b), "fake-secret-test") {
		t.Fatal("incorrect saved data")
	}
}

func TestDrawingEvents(t *testing.T) {
	var events []string
	o := output{drawing: true, thread: "here", report: func(stage string) { events = append(events, stage) }}
	send := func(name, data string) {
		t.Helper()
		if err := o.event(name, []byte(data)); err != nil {
			t.Fatal(err)
		}
	}
	send("turn/started", `{"threadId":"other"}`)
	send("turn/started", `{"threadId":"here"}`)
	send("item/started", `{"threadId":"here","item":{"type":"agentMessage"}}`)
	send("item/started", `{"threadId":"other","item":{"type":"imageGeneration"}}`)
	send("item/started", `{"threadId":"here","item":{"type":"imageGeneration"}}`)
	send("item/completed", `{"threadId":"here","item":{"type":"imageGeneration","status":"failed"}}`)
	send("item/completed", `{"threadId":"here","item":{"type":"imageGeneration","result":"private"}}`)
	send("turn/completed", `{"threadId":"here","turn":{"status":"completed","items":[{"type":"imageGeneration","result":"private"}]}}`)
	if strings.Join(events, ",") != "accepted,generating,received" {
		t.Fatal(events)
	}
}
