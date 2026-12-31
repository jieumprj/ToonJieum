#!/bin/sh
set -eu
cd "$(dirname "$0")"
version=$(cat VERSION)
go test ./...
go vet ./...
go mod verify
cache="${TOONJIEUM_CACHE:-${TMPDIR:-/tmp}/toonjieum-codex-0.180.0}"
mkdir -p "$cache"

build_windows() {
  folder="dist/$2"
  runtime="$folder/runtime"
  bundle="$cache/win32-$2.tgz"
  if [ ! -f "$bundle" ]; then
    curl --retry 2 -fsSL "https://registry.npmjs.org/@openai/codex/-/codex-0.180.0-win32-$2.tgz" -o "$bundle.part"
    mv "$bundle.part" "$bundle"
  fi
  echo "$3  $bundle" | shasum -a 256 -c -
  mkdir -p "$runtime"
  prefix="package/vendor/$4-pc-windows-msvc"
  tar xzf "$bundle" -C "$runtime" --strip-components=3 \
    "$prefix/bin/codex.exe" "$prefix/bin/codex-code-mode-host.exe" "$prefix/codex-package.json" \
    "$prefix/codex-resources/codex-command-runner.exe" "$prefix/codex-resources/codex-windows-sandbox-setup.exe"
  cp third_party/Codex-*.txt "$runtime/"
  CGO_ENABLED=0 GOOS=windows GOARCH="$1" go vet -tags "desktop,production" ./...
  CGO_ENABLED=0 GOOS=windows GOARCH="$1" go build -tags "desktop,production" -trimpath -ldflags="-s -w -H=windowsgui" -o "$folder/ToonJieum.exe" .
  sed "1s/(ToonJieum)/(ToonJieum) $version/" GUIDE.txt > "$folder/GUIDE.txt"
  cp web/OFL.txt third_party/Desktop-LICENSES.txt "$folder/"
  test -s "$runtime/bin/codex-code-mode-host.exe"
  archive="ToonJieum-$version-Windows-$2.zip"
  tmp="../.$$.tmp-$2.zip"
  (cd "$folder" && zip -q -X -MM "$tmp" ToonJieum.exe GUIDE.txt OFL.txt Desktop-LICENSES.txt runtime/bin/codex.exe \
    runtime/bin/codex-code-mode-host.exe runtime/codex-package.json runtime/Codex-*.txt runtime/codex-resources/*.exe)
  mv "$folder/$tmp" "dist/$archive"
  ln -f "dist/$archive" "dist/ToonJieum-Windows-$2.zip"
}
build_windows amd64 x64 a268036769577a16341c3adfa83671ad659d18e955f8293ef803ef8ada7774ed x86_64
build_windows arm64 arm64 5447ce51ce4c8609e9f662850a57fa13b692d265857ff82937a1d46d490068c7 aarch64
(cd dist && shasum -a 256 "ToonJieum-$version-Windows-x64.zip" "ToonJieum-$version-Windows-arm64.zip" > SHA256SUMS.txt)
