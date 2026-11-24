#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(cd ../.. && pwd)"

(cd "$ROOT" && pnpm turbo run build --filter=@localdrop/server --filter=@localdrop/web >/dev/null)
swift build -c release --explicit-target-dependency-import-check error

APP=build/localdrop.app
SERVER="$APP/Contents/Resources/server"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$SERVER/web"
cp Info.plist "$APP/Contents/"
cp Resources/AppIcon.icns "$APP/Contents/Resources/"
cp .build/release/Localdrop "$APP/Contents/MacOS/Localdrop"
cp "$(command -v node | xargs realpath)" "$SERVER/node"
cp "$ROOT/apps/server/bundle/localdrop-server.mjs" "$SERVER/"
cp -R "$ROOT/apps/web/dist/." "$SERVER/web/"
codesign --force --sign - "$APP"

echo "Built $PWD/$APP ($(du -sh "$APP" | cut -f1))"
