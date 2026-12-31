package main

import (
	"bytes"
	"context"
	"encoding/binary"
	"hash/crc32"
	"image"
	"image/jpeg"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Exercise the same child process entry point when os.Executable is the test binary.
func TestMain(m *testing.M) {
	if len(os.Args) == 2 && os.Args[1] == referenceWorker {
		main()
		return
	}
	if len(os.Args) == 3 && os.Args[1] == "--apply-update" && !prepareLaunch() {
		return
	}
	os.Exit(m.Run())
}

func TestPickReference(t *testing.T) {
	path := filepath.Join(t.TempDir(), "참고 사진.png")
	var selected string
	d := Desktop{
		app: &app{dir: t.TempDir()}, root: context.Background(),
		chooseImage: func() (string, error) { return selected, nil },
	}
	pick := func() (any, error) {
		return d.Request("photo", "pickReference", "{}")
	}
	if result, err := pick(); err != nil || result != "" {
		t.Fatal("cancelled picker", result, err)
	}
	selected = path
	if _, err := pick(); err == nil {
		t.Fatal("missing file accepted")
	}
	if err := os.WriteFile(path, []byte("not a PNG"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := pick(); err == nil || !strings.Contains(err.Error(), "읽을 수 없어요") {
		t.Fatal("decoder failure", err)
	}
	if err := os.Truncate(path, maxPhotoBytes+1); err != nil {
		t.Fatal(err)
	}
	if _, err := pick(); err == nil || !strings.Contains(err.Error(), "30MB") {
		t.Fatal("size limit", err)
	}
	if entries, err := os.ReadDir(d.app.dir); err != nil || len(entries) != 0 {
		t.Fatal("failed import left files", err)
	}
	var src bytes.Buffer
	if err := png.Encode(&src, image.NewGray(image.Rect(0, 0, 2400, 1800))); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, src.Bytes(), 0600); err != nil {
		t.Fatal(err)
	}
	result, err := pick()
	if err != nil || !validID.MatchString(result.(string)) {
		t.Fatal("retry after failure", result, err)
	}
	data, err := d.app.readArt(result.(string))
	if err != nil {
		t.Fatal(err)
	}
	got, err := png.Decode(bytes.NewReader(data))
	if err != nil || got.Bounds() != image.Rect(0, 0, 1280, 960) {
		t.Fatal("wrong preview", err)
	}
}

func TestReferenceResolution(t *testing.T) {
	var src, dst bytes.Buffer
	if err := png.Encode(&src, image.NewGray(image.Rect(0, 0, 1, 1))); err != nil {
		t.Fatal(err)
	}
	// A small compressed file can declare an enormous pixel buffer.
	h := src.Bytes()
	binary.BigEndian.PutUint32(h[16:], 10000)
	binary.BigEndian.PutUint32(h[20:], 10000)
	binary.BigEndian.PutUint32(h[29:], crc32.ChecksumIEEE(h[12:29]))
	if code := convertReference(&src, &dst); code != largePhoto || dst.Len() != 0 {
		t.Fatal("image header limit", code)
	}
}

func TestPhonePhotoOrientation(t *testing.T) {
	var src, dst bytes.Buffer
	if err := jpeg.Encode(&src, image.NewGray(image.Rect(0, 0, 40, 20)), nil); err != nil {
		t.Fatal(err)
	}
	// JPEG APP1 with EXIF orientation 6 (rotate 90 degrees clockwise).
	app1 := []byte{0xff, 0xe1, 0, 34, 'E', 'x', 'i', 'f', 0, 0, 'I', 'I', 42, 0, 8, 0, 0, 0,
		1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0}
	data := append([]byte{0xff, 0xd8}, app1...)
	data = append(data, src.Bytes()[2:]...)
	if code := convertReference(bytes.NewReader(data), &dst); code != 0 {
		t.Fatal(code)
	}
	got, err := png.Decode(&dst)
	if err != nil || got.Bounds() != image.Rect(0, 0, 20, 40) {
		t.Fatal("portrait orientation", err)
	}
}
