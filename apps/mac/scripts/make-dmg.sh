#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

./scripts/make-app.sh
VERSION="$(/usr/libexec/PlistBuddy -c "Print CFBundleShortVersionString" Info.plist)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -R build/localdrop.app "$STAGE/"
ln -s /Applications "$STAGE/Applications"
DMG="build/localdrop-$VERSION.dmg"
rm -f "$DMG"
hdiutil create -volname localdrop -srcfolder "$STAGE" -ov -format UDZO "$DMG" >/dev/null
echo "Built $PWD/$DMG ($(du -h "$DMG" | cut -f1))"
