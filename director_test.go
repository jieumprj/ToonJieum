package main

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

func TestDirectorInput(t *testing.T) {
	var request struct{ artRequest }
	err := json.Unmarshal([]byte(`{"direction":{"look":{"tone":"남색"},"characters":[{"name":"유나","color":"#02AAEF","sheet":"ref1","candidate":"ignored"}]},"edit":"재킷만 변경","reference":"source","plan":{"cast":"도시","panels":[{"scene":"정류장"},{"scene":"다른 장면"}]}}`), &request)
	if err != nil {
		t.Fatal(err)
	}
	req := request.artRequest
	prompt, refs, err := req.prepare("/api/edit")
	if err != nil || !reflect.DeepEqual(refs, []string{"source", "ref1"}) {
		t.Fatal(err, refs)
	}
	for _, v := range []string{"남색", "유나", "#02AAEF", "재킷만 변경", "정류장", "Edit IMAGE 1"} {
		if !strings.Contains(prompt, v) {
			t.Errorf("missing %s", v)
		}
	}
	for _, v := range []string{"ignored", "다른 장면", "ref1"} {
		if strings.Contains(prompt, v) {
			t.Errorf("unexpected %s", v)
		}
	}
	req.Reference = ""
	if _, _, err = req.prepare("/api/edit"); err == nil {
		t.Fatal("edit without original")
	}
	for _, op := range []string{"/api/draw", "/api/sheet"} {
		prompt, refs, err = req.prepare(op)
		if err != nil || len(refs) != 1 || refs[0] != "ref1" || strings.Contains(prompt, "재킷만 변경") {
			t.Fatal(op, refs, err)
		}
	}
	req.Direction.Characters = make([]Character, 5)
	if _, _, err = req.prepare("/api/draw"); err == nil {
		t.Fatal("more than four characters")
	}
	a := app{dir: t.TempDir()}
	if _, err := a.readArt("../img"); err == nil {
		t.Fatal("unsafe path")
	}
}

func TestTurnaround(t *testing.T) {
	r := artRequest{Style: "수채화", Direction: Direction{Characters: []Character{{Name: "민지"}}}}
	if _, _, err := r.prepare("/api/turnaround"); err == nil {
		t.Fatal("missing input")
	}
	ch := &r.Direction.Characters[0]
	ch.Description = "청록색 코트"
	prompt, refs, err := r.prepare("/api/turnaround")
	if err != nil || len(refs) != 0 || !strings.Contains(prompt, "청록색 코트") {
		t.Fatal(prompt, refs, err)
	}
	ch.Description = ""
	r.Reference = "photo-id"
	prompt, refs, err = r.prepare("/api/turnaround")
	if err != nil || !reflect.DeepEqual(refs, []string{"photo-id"}) {
		t.Fatal(err, refs)
	}
	for _, s := range []string{"landscape", "front view", "side profile", "back view", "민지", "수채화", "Photo of the person"} {
		if !strings.Contains(prompt, s) {
			t.Errorf("missing %s", s)
		}
	}
	ch.Sheet = "prior-id"
	ch.Description = "코트만 빨간색으로"
	prompt, refs, err = r.prepare("/api/turnaround")
	if err != nil || !reflect.DeepEqual(refs, []string{"photo-id", "prior-id"}) || !strings.Contains(prompt, "prior turnaround") || strings.Contains(prompt, "photo-id") || strings.Contains(prompt, "prior-id") || strings.Contains(prompt, "square") {
		t.Fatal(prompt, refs, err)
	}
	r.Reference = ""
	r.Plan = &Plan{Panels: []Panel{{Scene: "민지는 달린다"}, {Scene: "밤"}}}
	prompt, refs, err = r.prepare("/api/draw")
	if err != nil || !reflect.DeepEqual(refs, []string{"prior-id"}) || !strings.Contains(prompt, "코트만 빨간색으로") {
		t.Fatal(prompt, refs, err)
	}
	ch.Description = strings.Repeat("가", 1501)
	if _, _, err := r.prepare("/api/turnaround"); err == nil {
		t.Fatal("oversized description")
	}
}
