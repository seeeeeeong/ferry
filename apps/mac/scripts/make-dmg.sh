#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "${SKIP_APP_BUILD:-}" != 1 ]]; then
  ./scripts/make-app.sh
fi
VERSION="$(/usr/libexec/PlistBuddy -c "Print CFBundleShortVersionString" Info.plist)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -R build/skiff.app "$STAGE/"
ln -s /Applications "$STAGE/Applications"
DMG="build/skiff-$VERSION.dmg"
rm -f "$DMG"
hdiutil create -volname skiff -srcfolder "$STAGE" -ov -format UDZO "$DMG" >/dev/null
echo "Built $PWD/$DMG ($(du -h "$DMG" | cut -f1))"
