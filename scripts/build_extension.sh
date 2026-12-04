#!/usr/bin/env bash

set -euo pipefail
cd "$(dirname "$0")/.."

echo "Building React extension UI..."
(cd web && npm run build:extension)

python3 - <<'EOF'
import json
m = json.load(open("extension/manifest.json"))
required = {"manifest_version", "name", "version", "background", "action", "permissions"}
missing = required - m.keys()
assert not missing, f"manifest missing: {missing}"
print("✓ manifest valid -", m["name"], "v" + m["version"])
EOF

node --check extension/background.js && echo "✓ background.js syntax OK"
node --check extension/dwell.js && echo "✓ dwell.js syntax OK"
node --check extension/session-bridge.js && echo "✓ session-bridge.js syntax OK"
node --check extension/assets/popup.js && echo "✓ popup.js syntax OK"

[[ -d capture/node_modules ]] || (cd capture && npm ci --silent)
(cd capture && node build.mjs)

mkdir -p dist
rm -f dist/markbase-extension-v*.zip

VERSION=$(python3 -c "import json;print(json.load(open('extension/manifest.json'))['version'])")
OUT="dist/markbase-extension-v${VERSION}.zip"

python3 - "$VERSION" "$OUT" <<'EOF'
import sys, zipfile, os
version, out = sys.argv[1], sys.argv[2]
os.makedirs("dist", exist_ok=True)
try:
    import shutil
    if shutil.which("zip"):
        r = os.system(f'cd extension && zip -qr "../{out}" . -x "*.DS_Store"')
        if r != 0:
            raise RuntimeError("zip failed")
    else:
        raise RuntimeError("no zip binary")
except Exception:
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for root, _dirs, files in os.walk("extension"):
            for f in files:
                p = os.path.join(root, f)
                z.write(p, os.path.relpath(p, "extension"))
EOF

# Firefox has no MV3 service workers: same code, manifest swapped to an event page.
FF_OUT="dist/markbase-extension-firefox-v${VERSION}.xpi"
FF_DIR=$(mktemp -d)
trap 'rm -rf "$FF_DIR"' EXIT
cp -r extension/. "$FF_DIR"
python3 - "$FF_DIR/manifest.json" <<'EOF2'
import json, sys
p = sys.argv[1]
m = json.load(open(p))
m["background"] = {"scripts": ["background.js"]}
m["browser_specific_settings"] = {"gecko": {"id": "sync@markbase.dev", "strict_min_version": "128.0"}}
json.dump(m, open(p, "w"), indent=2)
EOF2
rm -f dist/markbase-extension-firefox-v*.xpi
(cd "$FF_DIR" && python3 -m zipfile -c "$OLDPWD/$FF_OUT" .)

SIZE=$(du -h "$OUT" | cut -f1)
echo "✅ Packed: $OUT ($SIZE) - upload as-is to the Chrome Web Store or load extension/ unpacked."
echo "🦊 Firefox: $FF_OUT - load via about:debugging > Load Temporary Add-on (unsigned until submitted to AMO)."
echo "📦 Extension build complete → $(pwd)/$OUT"
