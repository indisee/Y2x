#!/usr/bin/env bash
# Static checks for the extension. Run before building or committing.
#
#   scripts/lint.sh
#
# 1. JavaScript syntax (needs node; skipped with a warning if missing)
# 2. JSON validity (manifest, locales)
# 3. Every file referenced in manifest.json exists
# 4. Privacy: no team ID / bundle prefix from Config/Signing.local.xcconfig leaks into
#    files that would be committed.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RES="$ROOT/Shared (Extension)/Resources"
failed=0
fail() { echo "✗ $*" >&2; failed=1; }

# --- 1. JavaScript syntax
if command -v node >/dev/null 2>&1; then
    while IFS= read -r -d '' file; do
        node --check "$file" >/dev/null 2>&1 || fail "JS syntax: ${file#"$ROOT"/}"
    done < <(find "$RES" -name '*.js' -print0)
else
    echo "! node not found — skipping JS syntax check" >&2
fi

# --- 2. JSON
while IFS= read -r -d '' file; do
    python3 -m json.tool "$file" >/dev/null 2>&1 || fail "Invalid JSON: ${file#"$ROOT"/}"
done < <(find "$RES" -name '*.json' -print0)

# --- 3. Files referenced by the manifest
python3 - "$RES" <<'PY' || failed=1
import json, os, sys
res = sys.argv[1]
m = json.load(open(os.path.join(res, "manifest.json")))
refs = []
for cs in m.get("content_scripts", []):
    refs += cs.get("js", []) + cs.get("css", [])
refs += list(m.get("icons", {}).values())
action = m.get("action", {})
refs += [action.get("default_popup"), action.get("default_icon")]
refs.append(m.get("options_ui", {}).get("page"))
missing = [r for r in refs if isinstance(r, str) and not os.path.isfile(os.path.join(res, r))]
for r in missing:
    print(f"✗ manifest.json references missing file: {r}", file=sys.stderr)
sys.exit(1 if missing else 0)
PY

# --- 4. Privacy
LOCAL="$ROOT/Config/Signing.local.xcconfig"
if [[ -f "$LOCAL" ]]; then
    value() { sed -nE "s/^[[:space:]]*$1[[:space:]]*=[[:space:]]*([^[:space:]]+).*/\1/p" "$LOCAL" | tail -1; }
    secrets=()
    team="$(value DEVELOPMENT_TEAM)";      [[ -n "$team" ]] && secrets+=("$team")
    prefix="$(value Y2X_BUNDLE_ID_PREFIX)"; [[ -n "$prefix" ]] && secrets+=("$prefix")

    if git -C "$ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
        # Tracked + untracked-but-not-ignored = what a commit could contain.
        list_files() { git -C "$ROOT" ls-files -z --cached --others --exclude-standard; }
    else
        list_files() {
            (cd "$ROOT" && find . -type f \
                -not -path './build/*' -not -path '*/xcuserdata/*' -not -name '.DS_Store' \
                -not -path './Config/Signing.local.xcconfig' -not -path './Test/*.mov' -print0)
        }
    fi

    for secret in "${secrets[@]}"; do
        hits="$(cd "$ROOT" && list_files | xargs -0 grep -lIF -- "$secret" 2>/dev/null || true)"
        [[ -n "$hits" ]] && fail "Personal value from Signing.local.xcconfig found in:"$'\n'"$hits"
    done
fi

if [[ $failed -ne 0 ]]; then
    echo "Lint failed." >&2
    exit 1
fi
echo "✓ lint passed"
