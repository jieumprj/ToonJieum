#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
version=${1:?Usage: scripts/set-version.sh 0.1}
if ! printf '%s\n' "$version" | grep -Eq '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*))?$'; then
  echo "Expected a version such as 0.1 or 0.1.1" >&2
  exit 1
fi
case "$version" in
  *.*.*) windows="$version.0" ;;
  *) windows="$version.0.0" ;;
esac
go-winres simply --icon scripts/ToonJieum.ico --arch amd64,arm64 --manifest gui \
  --product-version "$windows" --file-version "$windows" \
  --file-description '툰지음 시나리오 작업실' --product-name '툰지음 (ToonJieum)' \
  --original-filename 'ToonJieum.exe'
printf '%s\n' "$version" > VERSION
