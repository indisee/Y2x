#!/usr/bin/env bash
# Builds the Y2x app (which carries the Safari extension).
#
#   scripts/build.sh mac  [debug|release] [--run]   macOS app; --run launches it so Safari picks it up
#   scripts/build.sh ios  [debug|release]           iOS app for the Simulator
#   scripts/build.sh clean                          delete build/
#
# Output goes to build/ (git-ignored). Signing comes from Config/Signing.local.xcconfig;
# without a team ID the macOS app is signed ad-hoc (see docs/DEVELOPMENT.md → "Building without a developer account").
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BUILD_DIR="$ROOT/build"
PROJECT="$ROOT/Y2x.xcodeproj"

usage() { sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-0}"; }

platform="${1:-}"
[[ -z "$platform" || "$platform" == "-h" || "$platform" == "--help" ]] && usage
shift

if [[ "$platform" == "clean" ]]; then
    rm -rf "$BUILD_DIR"
    echo "✓ removed build/"
    exit 0
fi

config="Debug"
run=false
for arg in "$@"; do
    case "$arg" in
        debug)   config="Debug" ;;
        release) config="Release" ;;
        --run)   run=true ;;
        *) echo "Unknown argument: $arg" >&2; usage 1 ;;
    esac
done

"$ROOT/scripts/lint.sh"

# Team ID from the local xcconfig, if any.
team=""
if [[ -f "$ROOT/Config/Signing.local.xcconfig" ]]; then
    team="$(sed -nE 's/^[[:space:]]*DEVELOPMENT_TEAM[[:space:]]*=[[:space:]]*([^[:space:]]+).*/\1/p' \
        "$ROOT/Config/Signing.local.xcconfig" | tail -1)"
fi
# Y2X_ADHOC=1 ignores the local team (used by `package.sh --public`).
[[ "${Y2X_ADHOC:-0}" == "1" ]] && team=""

# manifest.json is the single source of the version; the app gets the same one.
version="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' \
    "$ROOT/Shared (Extension)/Resources/manifest.json")"

args=(-project "$PROJECT" -configuration "$config" -derivedDataPath "$BUILD_DIR" -quiet
      MARKETING_VERSION="$version")
# Release: strip debug symbols, whose object-file paths would otherwise point into the local home folder.
[[ "$config" == "Release" ]] && args+=(DEPLOYMENT_POSTPROCESSING=YES STRIP_INSTALLED_PRODUCT=YES)
# Y2X_BUNDLE_ID_PREFIX in the environment overrides the xcconfig value.
[[ -n "${Y2X_BUNDLE_ID_PREFIX:-}" ]] && args+=(Y2X_BUNDLE_ID_PREFIX="$Y2X_BUNDLE_ID_PREFIX")

case "$platform" in
    mac)
        args+=(-scheme "Y2x (macOS)" -destination "generic/platform=macOS")
        if [[ -n "$team" ]]; then
            args+=(-allowProvisioningUpdates)
        else
            if [[ "${Y2X_ADHOC:-0}" == "1" ]]; then
                echo "! Ad-hoc signing (Y2X_ADHOC=1)." >&2
            else
                echo "! No DEVELOPMENT_TEAM in Config/Signing.local.xcconfig — signing ad-hoc." >&2
            fi
            echo "  Safari will load it only with Develop → Developer Settings → Allow unsigned extensions." >&2
            args+=(CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- DEVELOPMENT_TEAM=)
        fi
        product="$BUILD_DIR/Build/Products/$config/Y2x.app"
        ;;
    ios)
        $run && { echo "--run is only supported for mac" >&2; exit 1; }
        # Simulator builds need no signing.
        args+=(-scheme "Y2x (iOS)" -destination "generic/platform=iOS Simulator" CODE_SIGNING_ALLOWED=NO)
        product="$BUILD_DIR/Build/Products/$config-iphonesimulator/Y2x.app"
        ;;
    *)
        echo "Unknown platform: $platform" >&2
        usage 1
        ;;
esac

echo "→ Building $platform ($config, v$version)…"
xcodebuild "${args[@]}" build
echo "✓ Built: ${product#"$ROOT"/}"

if $run; then
    # Quit a running copy first so the new extension build is the one Safari registers.
    osascript -e 'tell application id "'"$(defaults read "$product/Contents/Info" CFBundleIdentifier)"'" to quit' 2>/dev/null || true
    open "$product"
    echo "✓ Launched. Enable Y2x in Safari → Settings → Extensions if it is not on yet."
fi
