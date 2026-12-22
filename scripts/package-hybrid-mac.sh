#!/bin/bash
# Build the signed app, then create a plain disk image without Finder artwork.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(uname -s)" == Darwin && "$(uname -m)" == arm64 ]]
node_modules/.bin/electron-builder --config electron-builder.hybrid.yml --mac dir --arm64 --publish never

app="LearnHarness Hybrid.app"
version=$(node -p 'require("./package.json").version')
image="dist/LearnHarness-Hybrid-$version-arm64.dmg"
source_app="dist/mac-arm64/$app"
codesign --verify --deep --strict "$source_app"

# macOS 27 can lose files while creating a compressed image from -srcfolder.
# Copy into a mounted volume first, then compress the verified filesystem.
work=$(mktemp -d)
volume="$work/mount"
raw="$work/Hybrid.dmg"
mkdir "$volume"
mounted=false
cleanup() {
  if $mounted; then
    hdiutil detach "$volume" || return
  fi
  rm -f -- "$raw"
  rmdir "$volume" "$work" 2>/dev/null || true
}
trap cleanup EXIT

# Leave space for HFS+ metadata and files that take more space off APFS.
size_kib=$(du -sk "$source_app" | awk '{print $1}')
size_mib=$((size_kib * 3 / 2048 + 256))
hdiutil create -size "${size_mib}m" -fs HFS+ -volname "LearnHarness Hybrid $version" "$raw"
hdiutil attach -nobrowse -mountpoint "$volume" "$raw"
mounted=true
ditto "$source_app" "$volume/$app"
ln -s /Applications "$volume/Applications"
codesign --verify --deep --strict "$volume/$app"
hdiutil detach "$volume"
mounted=false
hdiutil convert "$raw" -format UDZO -ov -o "$image"
hdiutil verify "$image"
