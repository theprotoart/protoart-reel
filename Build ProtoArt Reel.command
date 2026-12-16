#!/bin/bash
# Double-click to build "ProtoArt Reel.app" next to this file and open it.
#   --no-open      build only (used by "Make DMG for friends.command")
#   --older-macs   the edition for Intel Macs on macOS 12 (Monterey) and 13 (Ventura): Electron 43 for Intel
#                  (downloaded once, checked against its published checksum) and Intel helpers made for macOS 12.
#                  Built into dist/older-macs/, so it never replaces the app next to this file.
# Electron comes from ./node_modules (npm ci && npx install-electron). As a local
# fallback it can reuse a copy from $REEL_ELECTRON_APP or ../app/node_modules,
# but only if it is exactly the version pinned in package.json.
cd "$(dirname "$0")"
ROOT="$(pwd)"
OPEN=1; LEGACY=0
for a in "$@"; do case "$a" in --no-open) OPEN=0 ;; --older-macs) LEGACY=1 ;; esac; done
SFX=""; [ "$LEGACY" = 1 ] && SFX="-older-macs"
exec > >(tee "$ROOT/build-log$SFX.txt") 2>&1

APP_NAME="ProtoArt Reel"
BUNDLE_ID="local.protoart.reel"
APP="$ROOT/$APP_NAME.app"
VERSION="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$ROOT/package.json" | head -1)"
ELECTRON_VERSION="$(sed -n 's/.*"electron": *"\([^"]*\)".*/\1/p' "$ROOT/package.json" | head -1)"
# what the helpers are made for: this Mac's kind (Apple silicon, macOS 14.2), or the older-Macs edition
ARCH=arm64; MINOS=14.2; CAP_MINOS=14.2
if [ "$LEGACY" = 1 ]; then
  ARCH=x86_64; MINOS=12.0; CAP_MINOS=12.3 # (the screen recorder: macOS's own needs 12.3)
  APP="$ROOT/dist/older-macs/$APP_NAME.app"; mkdir -p "$ROOT/dist/older-macs"
  # Electron 44 and on need macOS 13; 43 is the last for Monterey (security fixes until January 2027)
  ELECTRON_VERSION="43.9.1"
  ELECTRON_SHA256="87a3db70e9ee9d470b1dff87a8cd4c920e12f20d39ce64b992168d019bce2d7c" # electron-v43.9.1-darwin-x64.zip, from its SHASUMS256.txt
fi
RES="$APP/Contents/Resources"
step() { printf '\n== %s\n' "$*"; }
fail() { printf '\nSTATUS: FAILED (%s)\n' "$*"; [ -t 0 ] && read -r -p "Press Return to close this window." _; exit 1; }
clone() { cp -cR "$1" "$2" 2>/dev/null || cp -R "$1" "$2"; }

step "1/6 Checking"
[ "$(uname -s)" = "Darwin" ] || fail "this builds a Mac app, so it has to run on a Mac"
[ -f "$ROOT/app/main.js" ] || fail "app files missing"
ELECTRON_APP=""
if [ "$LEGACY" = 1 ]; then
  CACHE="$ROOT/.electron-cache"; ZIP="$CACHE/electron-v$ELECTRON_VERSION-darwin-x64.zip"; EDIR="$CACHE/electron-v$ELECTRON_VERSION-darwin-x64"
  if [ ! -d "$EDIR/Electron.app" ]; then
    mkdir -p "$CACHE"
    if [ ! -f "$ZIP" ]; then
      echo "Downloading Electron $ELECTRON_VERSION for Intel Macs (about 125 MB, once)…"
      curl -fL --progress-bar -o "$ZIP.part" "https://github.com/electron/electron/releases/download/v$ELECTRON_VERSION/electron-v$ELECTRON_VERSION-darwin-x64.zip" \
        && mv "$ZIP.part" "$ZIP" || fail "couldn't download Electron $ELECTRON_VERSION (check the internet connection)"
    fi
    echo "$ELECTRON_SHA256  $ZIP" | shasum -a 256 -c - >/dev/null 2>&1 || { mv "$ZIP" "$ZIP.bad"; fail "the Electron download didn't match its published checksum (set aside as .bad; try again)"; }
    rm -rf "$EDIR"; mkdir -p "$EDIR"
    ditto -x -k "$ZIP" "$EDIR" || fail "couldn't unpack Electron"
  fi
  ELECTRON_APP="$EDIR/Electron.app"
fi
[ -n "$ELECTRON_APP" ] || for candidate in "$ROOT/node_modules/electron/dist/Electron.app" "${REEL_ELECTRON_APP:-}" "$ROOT/../protoart-press/node_modules/electron/dist/Electron.app" "$ROOT/../protoart-wake/node_modules/electron/dist/Electron.app" "$ROOT/../app/node_modules/electron/dist/Electron.app"; do
  [ -n "$candidate" ] && [ -d "$candidate" ] && { ELECTRON_APP="$candidate"; break; }
done
[ -n "$ELECTRON_APP" ] || fail "Electron not found. Run: npm ci && npx install-electron"
FOUND_VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$ELECTRON_APP/Contents/Info.plist" 2>/dev/null)"
[ "$FOUND_VERSION" = "$ELECTRON_VERSION" ] || fail "Electron $FOUND_VERSION found, but Reel now uses $ELECTRON_VERSION. Double-click tools/Get Electron.command once, then build again"
ELECTRON_DIST="$(dirname "$ELECTRON_APP")"
echo "Electron $FOUND_VERSION from ${ELECTRON_APP/#$HOME/~}"
FUSES=""
for candidate in "$ROOT/node_modules/@electron/fuses/dist/bin.js" "$(dirname "$(dirname "$ELECTRON_DIST")")/@electron/fuses/dist/bin.js"; do
  [ -f "$candidate" ] && { FUSES="$candidate"; break; }
done
[ -n "$FUSES" ] || fail "@electron/fuses not found. Run: npm ci"
command -v node >/dev/null 2>&1 || fail "Node.js is needed to set Electron fuses"

step "2/6 App shell"
osascript -e "tell application \"$APP_NAME\" to quit" >/dev/null 2>&1 || true
rm -rf "$APP"
clone "$ELECTRON_APP" "$APP" || fail "couldn't copy Electron"
rm -f "$RES/default_app.asar"

step "3/6 App files"
mkdir -p "$RES/app"
cp "$ROOT/app/main.js" "$ROOT/app/preload.js" "$ROOT/app/hud-preload.js" "$ROOT/app/store.js" "$ROOT/app/validate.js" "$ROOT/app/package.json" "$RES/app/"
cp -R "$ROOT/app/engine" "$ROOT/app/renderer" "$ROOT/app/assets" "$ROOT/app/ai" "$RES/app/"
# (1.19) no compiled Python caches in the app: they hold this Mac's folder paths (your user name)
find "$RES/app" -name __pycache__ -type d -prune -exec rm -rf {} + 2>/dev/null
find "$RES/app" -name '__pycache__' -prune -exec rm -rf {} + 2>/dev/null || true

echo "Building the audio helpers (per-app audio, plug-in host, Voice Clean)…"
mkdir -p "$RES/app/bin"
if xcrun --find swiftc >/dev/null 2>&1; then
  xcrun swiftc -O -swift-version 5 -target $ARCH-apple-macos$MINOS \
    -framework CoreAudio -framework AudioToolbox -framework AVFoundation -framework CoreAudioKit -framework AppKit \
    "$ROOT/native/reel-audio.swift" -o "$RES/app/bin/reel-audio" >"$ROOT/audio-helper-log$SFX.txt" 2>&1 \
    && codesign --force --sign - "$RES/app/bin/reel-audio" >/dev/null 2>&1 && echo "Audio helper built." \
    || echo "The audio helper didn't build (see audio-helper-log$SFX.txt); per-app audio and plug-ins will be off."
  xcrun swiftc -O -swift-version 5 -target $ARCH-apple-macos$MINOS -framework Speech -framework AVFoundation \
    "$ROOT/native/reel-speech.swift" -o "$RES/app/bin/reel-speech" >"$ROOT/speech-helper-log$SFX.txt" 2>&1 \
    && codesign --force --sign - "$RES/app/bin/reel-speech" >/dev/null 2>&1 && echo "Speech helper built (auto captions)." \
    || echo "The speech helper didn't build (see speech-helper-log$SFX.txt); auto captions will be off."
  xcrun swiftc -O -swift-version 5 -target $ARCH-apple-macos$MINOS -framework AVFoundation -framework Accelerate -framework CoreMedia -framework CoreVideo -framework ImageIO -framework CoreGraphics \
    "$ROOT/native/reel-frames.swift" -o "$RES/app/bin/reel-frames" >"$ROOT/frames-helper-log$SFX.txt" 2>&1 \
    && codesign --force --sign - "$RES/app/bin/reel-frames" >/dev/null 2>&1 && echo "Frame reader built (fast Auto Edit and Smart Zoom watching)." \
    || echo "The frame reader didn't build (see frames-helper-log$SFX.txt); Auto Edit watches videos by playing them, as before."
  xcrun swiftc -O -swift-version 5 -target $ARCH-apple-macos$MINOS -framework AVFoundation -framework CoreMedia -framework CoreVideo \
    "$ROOT/native/reel-encode.swift" -o "$RES/app/bin/reel-encode" >"$ROOT/encode-helper-log$SFX.txt" 2>&1 \
    && codesign --force --sign - "$RES/app/bin/reel-encode" >/dev/null 2>&1 && echo "Encoder helper built (exports drawn by the Rust core)." \
    || echo "The encoder helper didn't build (see encode-helper-log$SFX.txt); exports are drawn by the editor, as before."
  xcrun swiftc -O -swift-version 5 -target $ARCH-apple-macos$CAP_MINOS -framework ScreenCaptureKit -framework AVFoundation -framework CoreMedia -framework VideoToolbox -framework CoreGraphics \
    "$ROOT/native/reel-capture.swift" -o "$RES/app/bin/reel-capture" >"$ROOT/capture-helper-log$SFX.txt" 2>&1 \
    && codesign --force --sign - "$RES/app/bin/reel-capture" >/dev/null 2>&1 && echo "Screen recorder built (macOS's own recorder, in Settings)." \
    || echo "The screen recorder didn't build (see capture-helper-log$SFX.txt); recordings use the usual recorder."
else
  echo "Swift isn't installed (xcode-select --install); per-app audio and plug-ins will be off."
fi
if xcrun --find clang >/dev/null 2>&1; then
  RN="$ROOT/native/rnnoise"
  xcrun clang -O3 -arch $ARCH -mmacosx-version-min=$MINOS -I"$RN" -o "$RES/app/bin/reel-voice" "$ROOT/native/reel-voice.c" \
    "$RN/denoise.c" "$RN/rnn.c" "$RN/rnn_data.c" "$RN/pitch.c" "$RN/kiss_fft.c" "$RN/celt_lpc.c" -lm >"$ROOT/voice-helper-log$SFX.txt" 2>&1 \
    && codesign --force --sign - "$RES/app/bin/reel-voice" >/dev/null 2>&1 && echo "Voice Clean built." \
    || echo "Voice Clean didn't build (see voice-helper-log$SFX.txt); the built-in voice tools will be off."
else
  echo "clang isn't installed (xcode-select --install); the built-in voice tools will be off."
fi
# reel-core: the Rust helper (step one of moving Reel's heavy work to Rust). Built only where Rust is installed
# (tools/Get Rust.command), and shipped only if it gives exactly the same answers as the JavaScript it replaces.
CARGO="$(command -v cargo || true)"; [ -n "$CARGO" ] || { [ -x "$HOME/.cargo/bin/cargo" ] && CARGO="$HOME/.cargo/bin/cargo"; }
if [ -n "$CARGO" ] && [ "$LEGACY" = 1 ]; then
  CORE="$ROOT/native/reel-core"; RT=x86_64-apple-darwin
  RUSTUP="$(command -v rustup || echo "$HOME/.cargo/bin/rustup")"
  : >"$ROOT/core-helper-log$SFX.txt"
  # Rust's Intel support (about 30 MB, once). Listed as installed but its files missing (a download cut short): again.
  SYSROOT="$("$(dirname "$CARGO")/rustc" --print sysroot 2>/dev/null)"
  if [ -x "$RUSTUP" ] && [ ! -d "$SYSROOT/lib/rustlib/$RT/lib" ]; then
    echo "Getting Rust's Intel support (once)…"
    "$RUSTUP" target remove "$RT" >>"$ROOT/core-helper-log$SFX.txt" 2>&1
    "$RUSTUP" target add "$RT" >>"$ROOT/core-helper-log$SFX.txt" 2>&1 || echo "Rust's Intel support didn't download (see core-helper-log$SFX.txt)."
  fi
  if ( cd "$CORE" && MACOSX_DEPLOYMENT_TARGET=12.0 "$CARGO" build --release --offline -q --target "$RT" ) >>"$ROOT/core-helper-log$SFX.txt" 2>&1; then
    BIN="$CORE/target/$RT/release/reel-core"
    if arch -x86_64 /usr/bin/true 2>/dev/null; then
      if REEL_CORE="$BIN" REEL_CORE_STRICT=1 node --test "$ROOT/tests/rustcore.test.mjs" >>"$ROOT/core-helper-log$SFX.txt" 2>&1; then
        cp "$BIN" "$RES/app/bin/reel-core" && codesign --force --sign - "$RES/app/bin/reel-core" >/dev/null 2>&1 && echo "Rust core built for Intel and checked against the JavaScript (under Rosetta)."
      else echo "The Intel Rust core didn't match (see core-helper-log$SFX.txt); this edition uses the JavaScript instead."; fi
    else echo "Rosetta isn't installed here, so the Intel Rust core can't be checked; this edition uses the JavaScript instead."; fi
  else echo "The Rust core didn't build for Intel (see core-helper-log$SFX.txt); this edition uses the JavaScript instead."; fi
elif [ -n "$CARGO" ]; then
  CORE="$ROOT/native/reel-core"
  if ( cd "$CORE" && "$CARGO" test --release --offline -q && "$CARGO" build --release --offline -q ) >"$ROOT/core-helper-log.txt" 2>&1 \
    && REEL_CORE="$CORE/target/release/reel-core" REEL_CORE_STRICT=1 node --test "$ROOT/tests/rustcore.test.mjs" >>"$ROOT/core-helper-log.txt" 2>&1; then
    cp "$CORE/target/release/reel-core" "$RES/app/bin/reel-core" && codesign --force --sign - "$RES/app/bin/reel-core" >/dev/null 2>&1 \
      && echo "Rust core built and checked against the JavaScript (reel-core)."
  else
    echo "The Rust core didn't build or didn't match (see core-helper-log.txt); Reel uses the JavaScript instead."
  fi
else
  echo "Rust isn't installed (tools/Get Rust.command); Reel uses the JavaScript versions."
fi

step "4/6 Licenses"
mkdir -p "$RES/Licenses"
cp "$ROOT/LICENSE" "$RES/Licenses/ProtoArt-Reel-LICENSE.txt"
cp "$ROOT/NOTICE" "$RES/Licenses/ProtoArt-Reel-NOTICE.txt"
cp "$ROOT/THIRD_PARTY_NOTICES.md" "$RES/Licenses/THIRD_PARTY_NOTICES.md"
cp "$ELECTRON_DIST/LICENSE" "$RES/Licenses/Electron-LICENSE.txt" || fail "Electron LICENSE missing"
cp "$ELECTRON_DIST/LICENSES.chromium.html" "$RES/Licenses/LICENSES.chromium.html" || fail "Chromium licenses missing"
cp "$ROOT/native/rnnoise/COPYING" "$RES/Licenses/RNNoise-COPYING.txt" || fail "RNNoise license missing"
echo "Copied 6 license files."

step "5/6 Name, icon, file types, permissions"
PL="$APP/Contents/Info.plist"
PB=/usr/libexec/PlistBuddy
plset() { "$PB" -c "Set :$1 $3" "$PL" 2>/dev/null || "$PB" -c "Add :$1 $2 $3" "$PL"; }
pldel() { "$PB" -c "Delete :$1" "$PL" >/dev/null 2>&1 || true; }
plset CFBundleName string "\"$APP_NAME\""
plset CFBundleDisplayName string "\"$APP_NAME\""
plset CFBundleIdentifier string "$BUNDLE_ID"
plset CFBundleShortVersionString string "$VERSION"
plset CFBundleVersion string "$VERSION"
plset CFBundleIconFile string "icon.icns"
plset LSApplicationCategoryType string "public.app-category.video"
[ "$LEGACY" = 1 ] && plset LSMinimumSystemVersion string "12.0"
plset NSHumanReadableCopyright string "\"Apache-2.0 · ProtoArt Reel contributors\""
# Electron's template asks for allowances this app doesn't use; camera, microphone and
# audio capture stay (with our own wording) because recording needs them.
for key in NSBluetoothAlwaysUsageDescription NSBluetoothPeripheralUsageDescription NSAppTransportSecurity ElectronAsarIntegrity; do
  pldel "$key"
done
plset NSCameraUsageDescription string "\"ProtoArt Reel records your camera when you turn Camera on for a recording.\""
plset NSMicrophoneUsageDescription string "\"ProtoArt Reel records your microphone when you turn Microphone on for a recording.\""
plset NSAudioCaptureUsageDescription string "\"ProtoArt Reel records the sound your Mac plays when you turn Computer audio on for a recording.\""
plset NSSpeechRecognitionUsageDescription string "\"ProtoArt Reel turns speech in your clips into captions and a transcript you can edit by. It runs on this Mac when your language allows.\""
plset NSScreenCaptureUsageDescription string "\"ProtoArt Reel records the screen or window you pick.\""
# .reel projects are folders shown as one document
pldel CFBundleDocumentTypes
pldel UTExportedTypeDeclarations
plutil -replace UTExportedTypeDeclarations -json '[{"UTTypeIdentifier":"local.protoart.reel.project","UTTypeDescription":"ProtoArt Reel project","UTTypeConformsTo":["com.apple.package"],"UTTypeTagSpecification":{"public.filename-extension":["reel"]}}]' "$PL" || fail "couldn't set the project type"
plutil -replace CFBundleDocumentTypes -json '[{"CFBundleTypeName":"ProtoArt Reel project","CFBundleTypeRole":"Editor","LSTypeIsPackage":true,"LSHandlerRank":"Owner","LSItemContentTypes":["local.protoart.reel.project"]}]' "$PL" || fail "couldn't set the document type"
if [ -f "$ROOT/app/build/icon.png" ]; then
  ICONSET="$(mktemp -d)/icon.iconset"
  mkdir -p "$ICONSET"
  for s in 16 32 128 256 512; do
    sips -z $s $s "$ROOT/app/build/icon.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
    sips -z $((s * 2)) $((s * 2)) "$ROOT/app/build/icon.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
  done
  iconutil -c icns -o "$RES/icon.icns" "$ICONSET" && rm -f "$RES/electron.icns" && echo "Icon set."
fi

step "6/6 Hardening and signing"
# Fuses: no running the engine as plain Node, no NODE_OPTIONS / inspector, no
# extra file:// privileges (the panel is served from app://), encrypted cookies.
node "$FUSES" write --app "$APP" RunAsNode=off EnableNodeOptionsEnvironmentVariable=off \
  EnableNodeCliInspectArguments=off GrantFileProtocolExtraPrivileges=off EnableCookieEncryption=on >/dev/null \
  || fail "couldn't set Electron fuses"
node "$FUSES" read --app "$APP" | grep -E "RunAsNode|NodeOptions|Inspect|FileProtocol|Cookie" | sed 's/^/  /'
xattr -cr "$APP" 2>/dev/null || true
# A stable signing name keeps macOS permissions (screen, microphone, Input Monitoring) across rebuilds.
# Ad hoc signing makes every build look like a new app to macOS. If you've made a certificate called
# "ProtoArt Local Signing" (Keychain Access › Certificate Assistant › Create a Certificate…, type Code
# Signing), it's used; otherwise the build is signed ad hoc as before.
SIGN_ID="-"; SIGN_NAME="ad hoc"
if security find-identity -v -p codesigning 2>/dev/null | grep -q '"ProtoArt Local Signing"'; then
  SIGN_ID="ProtoArt Local Signing"; SIGN_NAME="ProtoArt Local Signing (permissions carry over)"
fi
codesign --force --deep --sign "$SIGN_ID" "$APP" >"$ROOT/codesign-log$SFX.txt" 2>&1 || fail "couldn't sign the app (see codesign-log$SFX.txt)"
codesign --verify --deep --strict "$APP" >/dev/null 2>&1 || fail "the signature didn't verify"
echo "Signed ($SIGN_NAME) and verified."
[ "$SIGN_ID" = "-" ] && echo "Note: after this rebuild macOS may need Reel removed and re-added under Screen & System Audio Recording."
touch "$APP"
echo
echo "STATUS: DONE"
[ "$OPEN" = 1 ] && open "$APP"
exit 0
