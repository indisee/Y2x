#!/usr/bin/env bash
# Builds a ready-to-install macOS artifact: a Release Y2x.app zipped into dist/.
#
#   scripts/package.sh            → dist/Y2x-<version>-macOS.zip (+ .sha256)
#   scripts/package.sh --reveal   …and show it in Finder
#   scripts/package.sh --public   build for a public release: ad-hoc signed, public bundle ID
#                                 (io.github.indisee.Y2x, or $Y2X_PUBLIC_BUNDLE_PREFIX), and
#                                 fail if the app contains your team ID, bundle prefix or home path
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
public=false
for arg in "$@"; do
    case "$arg" in
        --reveal) reveal=true ;;
        --public) public=true ;;
        -h|--help) awk 'NR > 1 && !/^#/ { exit } NR > 1 { sub(/^# ?/, ""); print }' "$0"; exit 0 ;;
        *) echo "Unknown argument: $arg" >&2; exit 1 ;;
    esac
done

version="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' \
    "$ROOT/Shared (Extension)/Resources/manifest.json")"

LSREGISTER=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister

# Remove the packaged app once we're done, success or failure. Left in place, it stays registered
# with macOS and Safari treats it as a second Y2x extension next to your debug build.
remove_release_app() {
    [[ -d "$APP" ]] || return 0
    "$LSREGISTER" -u "$APP" >/dev/null 2>&1 || true
    rm -rf "$APP"
}
trap remove_release_app EXIT

# Clean Release build so nothing stale ends up in the artifact.
remove_release_app
rm -rf "$ROOT/build/Build/Products/Release"
if $public; then
    Y2X_ADHOC=1 Y2X_BUNDLE_ID_PREFIX="${Y2X_PUBLIC_BUNDLE_PREFIX:-io.github.indisee}" \
        "$ROOT/scripts/build.sh" mac release
else
    "$ROOT/scripts/build.sh" mac release
fi

[[ -d "$APP" ]] || { echo "✗ Build output not found: $APP" >&2; exit 1; }

# --- Sanity checks on what we are about to ship
codesign --verify --deep --strict "$APP" || { echo "✗ Code signature is invalid" >&2; exit 1; }

app_version="$(defaults read "$APP/Contents/Info" CFBundleShortVersionString)"
[[ "$app_version" == "$version" ]] || { echo "✗ App version $app_version ≠ manifest $version" >&2; exit 1; }

appex="$APP/Contents/PlugIns/Y2x Extension.appex"
[[ -f "$appex/Contents/Resources/manifest.json" ]] || { echo "✗ Extension resources missing in the app" >&2; exit 1; }

# A public build must not carry anything personal: team ID, bundle prefix, home folder path.
if $public; then
    secrets=("$HOME/")
    local_cfg="$ROOT/Config/Signing.local.xcconfig"
    if [[ -f "$local_cfg" ]]; then
        while IFS= read -r v; do [[ -n "$v" ]] && secrets+=("$v"); done < <(
            sed -nE 's/^[[:space:]]*(DEVELOPMENT_TEAM|Y2X_BUNDLE_ID_PREFIX)[[:space:]]*=[[:space:]]*([^[:space:]]+).*/\2/p' "$local_cfg")
    fi
    for secret in "${secrets[@]}"; do
        if grep -rqaF -- "$secret" "$APP"; then
            echo "✗ Public build contains a personal value (from Signing.local.xcconfig or \$HOME)" >&2
            exit 1
        fi
    done
fi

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
