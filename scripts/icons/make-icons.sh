#!/usr/bin/env bash
# Regenerates every Y2x icon from scripts/icons/icons.py.
#
#   scripts/icons/make-icons.sh            write all icons into the project
#   scripts/icons/make-icons.sh --preview  only render into a temp folder and open it in Finder
#
# Writes:
#   Shared (Extension)/Resources/images/toolbar-icon.svg       Safari toolbar button
#   Shared (Extension)/Resources/images/icon-{48..512}.png     Safari extension icon
#   Shared (App)/Assets.xcassets/AppIcon.appiconset/*.png      macOS + iOS app icon
#   Shared (App)/Resources/Icon.png                            picture in the app window
#   docs/icon.png                                              README header
# Needs Python 3, Xcode command line tools (swiftc), and macOS (WebKit renders the SVGs).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HERE="$ROOT/scripts/icons"
preview=false
[[ "${1:-}" == "--preview" ]] && preview=true

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

python3 "$HERE/icons.py" "$work"
swiftc -O "$HERE/render.swift" -o "$work/render" 2>/dev/null

for kind in mac ext ios guides; do
    "$work/render" "$work/icon-$kind.svg" "$work/raw-$kind.png"
    sips -z 1024 1024 "$work/raw-$kind.png" --out "$work/master-$kind.png" >/dev/null
done

if $preview; then
    keep="$(mktemp -d)"
    cp "$work"/master-*.png "$work"/*.svg "$keep/"
    open "$keep"
    echo "✓ Preview in $keep (master-guides.png shows the grid)"
    exit 0
fi

images="$ROOT/Shared (Extension)/Resources/images"
appicon="$ROOT/Shared (App)/Assets.xcassets/AppIcon.appiconset"

cp "$work/toolbar-icon.svg" "$images/toolbar-icon.svg"
for size in 48 64 96 128 256 512; do
    sips -z "$size" "$size" "$work/master-ext.png" --out "$images/icon-$size.png" >/dev/null
done

for size in 16 32 64 128 256 512 1024; do
    sips -z "$size" "$size" "$work/master-mac.png" --out "$appicon/icon-mac-$size.png" >/dev/null
done
# iOS rejects app icons with an alpha channel: round-trip through JPEG to drop it.
sips -s format jpeg -s formatOptions 100 "$work/master-ios.png" --out "$work/ios.jpg" >/dev/null
sips -s format png "$work/ios.jpg" --out "$appicon/icon-ios-1024.png" >/dev/null

sips -z 384 384 "$work/master-mac.png" --out "$ROOT/Shared (App)/Resources/Icon.png" >/dev/null
sips -z 256 256 "$work/master-mac.png" --out "$ROOT/docs/icon.png" >/dev/null

echo "✓ Icons regenerated. Rebuild the app to see them (scripts/build.sh mac --run)."
