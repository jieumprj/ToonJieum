package main

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/png"
	"io"
	"os"
	"os/exec"
	"time"

	"github.com/disintegration/imaging"
	_ "golang.org/x/image/webp"
)

const (
	referenceWorker = "--convert-reference"
	maxPhotoBytes   = 30_000_000
	maxPhotoPixels  = 64_000_000
	referenceSide   = 1280
	invalidPhoto    = 10
	largePhoto      = 11
)

// The native picker is the only source of paths. WebView2 receives just an
// image ID, never the original photo, its path or a base64 copy.
func (d *Desktop) pickReference(ctx context.Context) (string, error) {
	path, err := d.chooseImage()
	if err != nil {
		return "", errors.New("사진 선택 창을 열 수 없어요. 다시 시도해 주세요.")
	}
	if path == "" || ctx.Err() != nil {
		return "", ctx.Err()
	}
	file, err := os.Open(path)
	if err != nil {
		return "", errors.New("사진을 열 수 없어요. 파일 위치와 읽기 권한을 확인해 주세요.")
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil || !info.Mode().IsRegular() || info.Size() > maxPhotoBytes {
		return "", errors.New("30MB 이하의 JPG, PNG 또는 WebP 사진을 선택해 주세요.")
	}
	exe, err := os.Executable()
	if err != nil {
		return "", errors.New("사진 변환기를 찾을 수 없어요. 툰지음을 다시 실행해 주세요.")
	}
	// A decoder crash or timeout must not take the editor down with it.
	ctx, cancel := context.WithTimeout(ctx, 45*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, exe, referenceWorker)
	hideConsole(cmd)
	cmd.Stdin = file
	data, err := cmd.Output()
	if ctx.Err() != nil {
		return "", errors.New("사진 변환이 중단됐어요. 크기를 줄인 뒤 다시 시도해 주세요.")
	}
	if err != nil {
		var exit *exec.ExitError
		if errors.As(err, &exit) {
			switch exit.ExitCode() {
			case invalidPhoto:
				return "", errors.New("사진을 읽을 수 없어요. 손상되지 않은 JPG, PNG 또는 WebP 파일을 선택해 주세요.")
			case largePhoto:
				return "", errors.New("사진 해상도가 너무 높아요. 6,400만 화소 이하로 줄여 주세요.")
			}
		}
		return "", errors.New("사진 변환에 실패했어요. 사진 크기를 줄이거나 다른 파일로 다시 시도해 주세요.")
	}
	if _, err := png.DecodeConfig(bytes.NewReader(data)); err != nil {
		return "", errors.New("변환된 사진을 확인할 수 없어요. 다른 사진을 선택해 주세요.")
	}
	return d.app.storeImage(data)
}

// Read a bounded snapshot so the file cannot change between preflight and
// decode. Re-encoding also strips camera metadata before saving the photo.
func convertReference(src io.Reader, dst io.Writer) int {
	data, err := io.ReadAll(io.LimitReader(src, maxPhotoBytes+1))
	if err != nil || len(data) > maxPhotoBytes {
		return invalidPhoto
	}
	cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || (format != "png" && format != "jpeg" && format != "webp") || cfg.Width <= 0 || cfg.Height <= 0 {
		return invalidPhoto
	}
	if cfg.Width > maxPhotoPixels/cfg.Height {
		return largePhoto
	}
	img, err := imaging.Decode(bytes.NewReader(data), imaging.AutoOrientation(true))
	if err != nil {
		return invalidPhoto
	}
	photo := imaging.Fit(img, referenceSide, referenceSide, imaging.Linear)
	if png.Encode(dst, photo) != nil {
		return invalidPhoto
	}
	return 0
}
