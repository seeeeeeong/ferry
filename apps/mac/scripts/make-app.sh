#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(cd ../.. && pwd)"

(cd "$ROOT" && pnpm turbo run build --filter=@ferry/server --filter=@ferry/web >/dev/null)
swift build -c release --explicit-target-dependency-import-check error

APP=build/ferry.app
SERVER="$APP/Contents/Resources/server"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$SERVER/web"
cp Info.plist "$APP/Contents/"
cp Resources/AppIcon.icns "$APP/Contents/Resources/"
cp .build/release/Ferry "$APP/Contents/MacOS/Ferry"
cp "$(command -v node | xargs realpath)" "$SERVER/node"
cp "$ROOT/apps/server/bundle/ferry-server.mjs" "$SERVER/"
cp -R "$ROOT/apps/web/dist/." "$SERVER/web/"
codesign --force --sign - "$APP"

echo "Built $PWD/$APP ($(du -sh "$APP" | cut -f1))"
