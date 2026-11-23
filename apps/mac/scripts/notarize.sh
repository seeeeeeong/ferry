#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

: "${DEVELOPER_ID:?Set DEVELOPER_ID to your "Developer ID Application: Name (TEAMID)" identity}"
: "${NOTARY_PROFILE:?Set NOTARY_PROFILE to a profile saved with xcrun notarytool store-credentials}"

./scripts/make-app.sh
codesign --force --options runtime --timestamp --sign "$DEVELOPER_ID" build/localdrop.app
./scripts/make-dmg.sh
VERSION="$(/usr/libexec/PlistBuddy -c "Print CFBundleShortVersionString" Info.plist)"
DMG="build/localdrop-$VERSION.dmg"
codesign --force --timestamp --sign "$DEVELOPER_ID" "$DMG"
xcrun notarytool submit "$DMG" --keychain-profile "$NOTARY_PROFILE" --wait
xcrun stapler staple "$DMG"
echo "Notarized $PWD/$DMG"
