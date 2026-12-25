#!/usr/bin/env bash
set -euo pipefail

# Builds ultra-lightweight, crash-proof signed SnugPaint Android APK + Play Store AAB.
# ALWAYS reuses /root/secrets/snugpaint-release.keystore and packageId uk.faleiro.snugpaint
# so future Android & Google Play Store updates install cleanly over previous versions!

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$ROOT_DIR/secrets/keystore.env"

VERSION_NAME="$(cat "$ROOT_DIR/VERSION" | tr -d '[:space:]')"
IFS='.' read -r MAJOR MINOR PATCH <<< "$VERSION_NAME"
VERSION_CODE="$((MAJOR * 10000 + MINOR * 100 + PATCH))"

export JAVA_HOME="$(ls -d /root/.bubblewrap/jdk/jdk-* 2>/dev/null | head -n 1 || echo /usr/lib/jvm/java-21-openjdk-amd64)"
export ANDROID_HOME="/root/.bubblewrap/android_sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export KEYSTORE_PATH KEYSTORE_PASSWORD KEY_ALIAS KEY_PASSWORD
export SNUGPAINT_VERSION_NAME="$VERSION_NAME"
export SNUGPAINT_VERSION_CODE="$VERSION_CODE"

echo "==> Building ultra-lightweight SnugPaint APK & AAB (versionName=${VERSION_NAME}, versionCode=${VERSION_CODE})"
echo "==> Package: ${PACKAGE_ID} | Keystore: ${KEYSTORE_PATH} (alias: ${KEY_ALIAS})"

cd "$ROOT_DIR/android"
# Remove any leftover old Bubblewrap Java files so only MainActivity compiles
rm -f app/src/main/java/uk/faleiro/snugpaint/Application.java \
      app/src/main/java/uk/faleiro/snugpaint/LauncherActivity.java \
      app/src/main/java/uk/faleiro/snugpaint/DelegationService.java

./gradlew assembleRelease bundleRelease --no-daemon

APK_OUT="$ROOT_DIR/android/app/build/outputs/apk/release/app-release.apk"
AAB_OUT="$ROOT_DIR/android/app/build/outputs/bundle/release/app-release.aab"

cp "$APK_OUT" "$ROOT_DIR/data/snugpaint.apk"
cp "$AAB_OUT" "$ROOT_DIR/android/app-release-bundle.aab"

echo "==> Published signed APK to $ROOT_DIR/data/snugpaint.apk ($(du -h "$ROOT_DIR/data/snugpaint.apk" | cut -f1))"
echo "==> Play Store AAB ready: $ROOT_DIR/android/app-release-bundle.aab ($(du -h "$ROOT_DIR/android/app-release-bundle.aab" | cut -f1))"
