package main

// Test transport for exercising the same web assets on non-Windows build hosts.
// The Windows application only calls Desktop.Request and never starts a server.
import (
	"encoding/json"
	"io/fs"
	"net/http"
	"path/filepath"
	"strings"
)

type headless struct {
	*app
	token, host string
}

func (a *headless) handler() http.Handler {
	sub, _ := fs.Sub(assets, "web")
	files := http.FileServerFS(sub)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Security-Policy", contentPolicy)
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if r.Host != a.host {
			http.Error(w, "Invalid host", 403)
			return
		}
		path := r.URL.Path
		if !strings.HasPrefix(path, "/api/") && !strings.HasPrefix(path, "/art/") {
			files.ServeHTTP(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if strings.HasPrefix(path, "/art/") {
			// An unguessable image name acts as a read-only capability.
			name := strings.TrimPrefix(path, "/art/")
			if !validID.MatchString(name) || r.Header.Get("Sec-Fetch-Site") != "same-origin" {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", "image/png")
			http.ServeFile(w, r, filepath.Join(a.dir, name+".png"))
			return
		}
		if r.Method != "POST" || r.Header.Get("X-ToonJieum") != a.token || r.Header.Get("Origin") != "http://"+a.host {
			http.Error(w, "Forbidden", 403)
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, 32<<20)
		w.Header().Set("Content-Type", "application/json")
		if path == "/api/session" {
			<-r.Context().Done()
			return
		}
		val, err := a.execute(r.Context(), path, r.Body, nil, nil)
		if err != nil {
			w.WriteHeader(400)
			val = M{"error": err.Error()}
		}
		json.NewEncoder(w).Encode(val)
	})
}
