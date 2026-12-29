#!/usr/bin/env bash
# Builds the fork's signed Android APK. Usage: scripts/build-personal-android.sh [abis]
# The key lives outside the repo. Android only updates an installed app with the same key.
set -euo pipefail

abis="${1:-arm64-v8a}"
root="$(cd "$(dirname "$0")/.." && pwd)"
key_dir="${PERSONAL_ANDROID_KEY_DIR:-$HOME/.local/share/noam-code}"
key="$key_dir/release.keystore"
password_file="$key_dir/password"

if [[ ! -f "$key" ]]; then
  mkdir -p "$key_dir"
  chmod 700 "$key_dir"
  (umask 077 && head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$password_file")
  keytool -genkeypair -keystore "$key" -storetype PKCS12 -alias release -keyalg RSA -keysize 4096 \
    -validity 20000 -dname "CN=Noam Code" -storepass:file "$password_file"
  chmod 600 "$key"
fi

export APP_VARIANT=personal EXPO_NO_GIT_STATUS=1 NODE_ENV=production CI=1
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"

cd "$root/apps/mobile"
node_modules/.bin/expo prebuild --platform android --no-install ${PREBUILD_CLEAN:+--clean}

cd android
./gradlew :app:assembleRelease \
  -Dorg.gradle.jvmargs="-Xmx3g -XX:MaxMetaspaceSize=1g -Dfile.encoding=UTF-8" \
  -PreactNativeArchitectures="$abis" \
  -x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease

built="app/build/outputs/apk/release/app-release.apk"
version="$(git -C "$root" rev-parse --short HEAD)"
out="$root/apps/mobile/android/noam-code-$version.apk"
apksigner="$(ls -d "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)"
"$apksigner" sign --ks "$key" --ks-pass "file:$password_file" --out "$out" "$built"
"$apksigner" verify "$out"
echo "$out"
