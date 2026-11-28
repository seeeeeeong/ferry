#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(cd ../.. && pwd)"

command -v bun >/dev/null || { echo "Install Bun $(cat "$ROOT/.bun-version") to build the server binary (brew install oven-sh/bun/bun)." >&2; exit 1; }
(cd "$ROOT" && pnpm turbo run build --filter=@ferry/server --filter=@ferry/web >/dev/null)
(cd "$ROOT/apps/server" && pnpm --silent compile >/dev/null)
swift build -c release --explicit-target-dependency-import-check error

APP=build/ferry.app
SERVER="$APP/Contents/Resources/server"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$SERVER/web"
cp Info.plist "$APP/Contents/"
cp Resources/AppIcon.icns "$APP/Contents/Resources/"
cp -R Resources/Fonts "$APP/Contents/Resources/"
cp .build/release/Ferry "$APP/Contents/MacOS/Ferry"
cp "$ROOT/apps/server/bundle/ferry-server" "$SERVER/ferry-server"
cp -R "$ROOT/apps/web/dist/." "$SERVER/web/"
codesign --force --sign - "$APP"

echo "Built $PWD/$APP ($(du -sh "$APP" | cut -f1))"
