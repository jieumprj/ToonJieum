package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// Exercise the pinned CLI's Code Mode host and actual imageGeneration notifications.
// Both inference and image responses come from loopback fixtures. No user profile.
func TestOfficialCodexDrawing(t *testing.T) {
	binary := os.Getenv("TEST_CODEX")
	if binary == "" {
		t.Skip("pass TEST_CODEX with its matching code-mode host")
	}
	for _, n := range []int{0, 5} {
		t.Run(fmt.Sprintf("%d-references", n), func(t *testing.T) { checkImageTool(t, binary, n) })
	}
}
func checkImageTool(t *testing.T, binary string, count int) {
	var fixture bytes.Buffer
	if err := png.Encode(&fixture, image.NewRGBA(image.Rect(0, 0, 32, 32))); err != nil {
		t.Fatal(err)
	}
	var turns, images atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method != "POST":
			http.NotFound(w, r)
		case strings.Contains(r.URL.Path, "/images/"):
			if count > 0 && !strings.HasSuffix(r.URL.Path, "/edits") {
				t.Errorf("expected image edit, got %s", r.URL.Path)
			}
			images.Add(1)
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(M{"created": 1, "data": []M{{"b64_json": base64.StdEncoding.EncodeToString(fixture.Bytes())}}})
		case strings.HasSuffix(r.URL.Path, "/responses"):
			var result M
			n := turns.Add(1)
			switch n {
			case 1:
				args := M{"prompt": "local test"}
				if count > 0 {
					args["num_last_images_to_include"] = count
				}
				js, _ := json.Marshal(args)
				result = M{"type": "custom_tool_call", "call_id": "draw-1", "name": "exec", "input": "generatedImage(await tools.image_gen__imagegen(" + string(js) + "))"}
			case 2:
				result = M{"type": "message", "id": "msg-1", "role": "assistant", "content": []M{{"type": "output_text", "text": "done"}}}
			default:
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			w.Header().Set("Content-Type", "text/event-stream")
			id := fmt.Sprintf("resp-%d", n)
			for _, event := range []M{
				{"type": "response.created", "response": M{"id": id}},
				{"type": "response.output_item.done", "item": result},
				{"type": "response.completed", "response": M{"id": id, "usage": M{"input_tokens": 0, "output_tokens": 0, "total_tokens": 0}}},
			} {
				b, _ := json.Marshal(event)
				fmt.Fprintf(w, "event: %s\ndata: %s\n\n", event["type"], b)
			}
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()
	c := client{home: t.TempDir(), binary: binary}
	conf := fmt.Sprintf(`model = "gpt-6.3-astra"
model_provider = "localtest"
check_for_update_on_startup = false
analytics.enabled = false
[model_providers.localtest]
name = "OpenAI"
base_url = "%s/v1"
wire_api = "responses"
supports_websockets = false
requires_openai_auth = false
http_headers.X-OpenAI-Actor-Authorization = "local-test-fixture"
`, server.URL)
	if err := os.WriteFile(filepath.Join(c.home, "config.toml"), []byte(conf), 0600); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	s, err := c.open(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer s.close()
	refs := make([][]byte, count)
	for j := range refs {
		refs[j] = fixture.Bytes()
	}
	var stages []string
	o, err := s.runTurn("Local drawing test.", "local test", nil, refs, func(stage string) { stages = append(stages, stage) })
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(stages, ",") != "accepted,generating,received" {
		t.Fatalf("unexpected stages: %v", stages)
	}
	data, err := c.imageData(o.image)
	if err != nil || images.Load() != 1 || !bytes.Equal(data, fixture.Bytes()) {
		t.Fatalf("model requests %d, image requests %d, result bytes %d, error %v", turns.Load(), images.Load(), len(data), err)
	}
}
