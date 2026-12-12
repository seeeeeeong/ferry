#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(cd ../.. && pwd)"

command -v bun >/dev/null || { echo "Install Bun $(cat "$ROOT/.bun-version") to build the server binary (brew install oven-sh/bun/bun)." >&2; exit 1; }
(cd "$ROOT" && pnpm turbo run build --filter=@skiff/server --filter=@skiff/web >/dev/null)
(cd "$ROOT/apps/server" && pnpm --silent compile >/dev/null)
swift build -c release --explicit-target-dependency-import-check error

APP=build/skiff.app
SERVER="$APP/Contents/Resources/server"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$SERVER/web"
cp Info.plist "$APP/Contents/"
cp Resources/AppIcon.icns "$APP/Contents/Resources/"
cp -R Resources/Fonts "$APP/Contents/Resources/"
cp .build/release/Skiff "$APP/Contents/MacOS/Skiff"
cp "$ROOT/apps/server/bundle/skiff-server" "$SERVER/skiff-server"
cp -R "$ROOT/apps/web/dist/." "$SERVER/web/"
codesign --force --sign - "$APP"

echo "Built $PWD/$APP ($(du -sh "$APP" | cut -f1))"
