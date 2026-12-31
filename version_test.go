package main

import (
	"bytes"
	"os"
	"regexp"
	"strings"
	"testing"
)

func TestReleaseVersion(t *testing.T) {
	version := strings.TrimSpace(appVersion)
	if !regexp.MustCompile(`^[0-9]+\.[0-9]+(\.[0-9]+)?$`).MatchString(version) || appVersion != version+"\n" {
		t.Fatal("invalid VERSION")
	}
	windows := version + strings.Repeat(".0", 3-strings.Count(version, "."))
	var utf16 []byte
	for _, ch := range windows {
		utf16 = append(utf16, byte(ch), 0)
	}
	utf16 = append(utf16, 0, 0)
	for _, arch := range []string{"amd64", "arm64"} {
		data, err := os.ReadFile("rsrc_windows_" + arch + ".syso")
		if err != nil || bytes.Count(data, utf16) < 2 {
			t.Fatalf("%s file and product versions must match %s. Run scripts/set-version.sh %s", arch, windows, version)
		}
	}
}
