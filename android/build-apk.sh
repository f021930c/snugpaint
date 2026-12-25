#!/usr/bin/env bash
set -euo pipefail

# Builds signed SnugPaint Android APK + Play Store AAB using the persistent release keystore.
# ALWAYS reuses /root/secrets/snugpaint-release.keystore and packageId uk.faleiro.snugpaint
# so future Android & Google Play Store updates install cleanly over previous versions!

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$ROOT_DIR/secrets/keystore.env"

VERSION_NAME="$(cat "$ROOT_DIR/VERSION" | tr -d '[:space:]')"
IFS='.' read -r MAJOR MINOR PATCH <<< "$VERSION_NAME"
VERSION_CODE="$((MAJOR * 10000 + MINOR * 100 + PATCH))"

echo "==> Building SnugPaint Android APK & AAB (versionName=${VERSION_NAME}, versionCode=${VERSION_CODE})"
echo "==> Package: ${PACKAGE_ID} | Keystore: ${KEYSTORE_PATH} (alias: ${KEY_ALIAS})"

cd "$ROOT_DIR/android"
export BUBBLEWRAP_KEYSTORE_PASSWORD="$KEYSTORE_PASSWORD"
export BUBBLEWRAP_KEY_PASSWORD="$KEY_PASSWORD"

# Update version in twa-manifest.json
node -e "
const fs = require('fs');
const m = JSON.parse(fs.readFileSync('twa-manifest.json', 'utf8'));
m.appVersionName = '${VERSION_NAME}';
m.appVersionCode = ${VERSION_CODE};
fs.writeFileSync('twa-manifest.json', JSON.stringify(m, null, 2) + '\n');
"

npx --yes @bubblewrap/cli update --skipVersionUpgrade
npx --yes @bubblewrap/cli build --skipPwaValidation

if [ -f app-release-signed.apk ]; then
  cp app-release-signed.apk "$ROOT_DIR/data/snugpaint.apk"
  echo "==> Published signed APK to $ROOT_DIR/data/snugpaint.apk (served at /download/snugpaint.apk)"
fi
if [ -f app-release-bundle.aab ]; then
  echo "==> Play Store bundle ready: $ROOT_DIR/android/app-release-bundle.aab"
fi
