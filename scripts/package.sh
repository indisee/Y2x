#!/usr/bin/env bash
# Builds a ready-to-install macOS artifact: a Release Y2x.app zipped into dist/.
#
#   scripts/package.sh            → dist/Y2x-<version>-macOS.zip (+ .sha256)
#   scripts/package.sh --reveal   …and show it in Finder
#
# The version comes from manifest.json. Signing comes from Config/Signing.local.xcconfig:
#   with a team ID  → signed with your Apple Development certificate (runs on your Macs)
#   without one     → ad-hoc; Safari needs "Allow unsigned extensions"
# The zip is not notarized, so Gatekeeper on another Mac will block it (see docs/DEVELOPMENT.md → "Packaging").
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$ROOT/dist"
APP="$ROOT/build/Build/Products/Release/Y2x.app"

reveal=false
for arg in "$@"; do
    case "$arg" in
        --reveal) reveal=true ;;
        -h|--help) sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
        *) echo "Unknown argument: $arg" >&2; exit 1 ;;
    esac
done

version="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' \
    "$ROOT/Shared (Extension)/Resources/manifest.json")"

# Clean Release build so nothing stale ends up in the artifact.
rm -rf "$ROOT/build/Build/Products/Release"
"$ROOT/scripts/build.sh" mac release

[[ -d "$APP" ]] || { echo "✗ Build output not found: $APP" >&2; exit 1; }

# --- Sanity checks on what we are about to ship
codesign --verify --deep --strict "$APP" || { echo "✗ Code signature is invalid" >&2; exit 1; }

app_version="$(defaults read "$APP/Contents/Info" CFBundleShortVersionString)"
[[ "$app_version" == "$version" ]] || { echo "✗ App version $app_version ≠ manifest $version" >&2; exit 1; }

appex="$APP/Contents/PlugIns/Y2x Extension.appex"
[[ -f "$appex/Contents/Resources/manifest.json" ]] || { echo "✗ Extension resources missing in the app" >&2; exit 1; }

team="$(codesign -dv "$APP" 2>&1 | sed -n 's/^TeamIdentifier=//p')"
if [[ -z "$team" || "$team" == "not set" ]]; then
    signing="ad-hoc (needs “Allow unsigned extensions” in Safari)"
else
    signing="Apple Development"
fi

# --- Zip (ditto keeps the code signature and extended attributes intact)
mkdir -p "$DIST"
zip="$DIST/Y2x-$version-macOS.zip"
rm -f "$zip" "$zip.sha256"
ditto -c -k --sequesterRsrc --keepParent "$APP" "$zip"
(cd "$DIST" && shasum -a 256 "$(basename "$zip")" > "$(basename "$zip").sha256")

size="$(du -h "$zip" | cut -f1 | tr -d ' ')"
echo
echo "✓ Artifact: ${zip#"$ROOT"/} ($size)"
echo "  Version:  $version"
echo "  Signing:  $signing"
echo "  SHA-256:  $(cut -d' ' -f1 < "$zip.sha256")"
echo
echo "Install: unzip, move Y2x.app to /Applications, open it once, then enable Y2x in Safari → Settings → Extensions."

$reveal && open -R "$zip"
exit 0
