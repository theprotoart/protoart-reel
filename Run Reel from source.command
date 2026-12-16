#!/bin/bash
# Opens ProtoArt Reel straight from this folder's source (no build, no DMG): the newest changes, as they are.
# For trying changes quickly. The real app (and the DMG) still come from "Build ProtoArt Reel.command".
cd "$(dirname "$0")" || exit 1
if [ ! -x node_modules/.bin/electron ]; then
  echo "Electron isn't installed here yet: run  npm install  in this folder once, then open this again."
  read -r -p "Press Return to close this window."
  exit 1
fi
# an earlier copy of it still open: closed first, so this one has the newest files
pkill -f "node_modules/electron/dist/Electron.app/Contents/MacOS/Electron app" 2>/dev/null
sleep 0.5
# (1.23) macOS's own screen recorder (two windows without the pointer in both): built here once, and again when
# its source changes. Without Xcode's command line tools it's skipped and recordings use the usual recorder.
if [ ! -x app/bin/reel-capture ] || [ native/reel-capture.swift -nt app/bin/reel-capture ]; then
  mkdir -p app/bin
  echo "Building macOS's screen recorder (once)…"
  if [ "$(uname -m)" = arm64 ]; then TGT=arm64-apple-macos14.2; else TGT=x86_64-apple-macos12.3; fi
  xcrun swiftc -O -swift-version 5 -target $TGT -framework ScreenCaptureKit -framework AVFoundation -framework CoreMedia -framework VideoToolbox -framework CoreGraphics \
    native/reel-capture.swift -o app/bin/reel-capture > capture-helper-log.txt 2>&1 \
    && codesign --force --sign - app/bin/reel-capture > /dev/null 2>&1 && echo "Built." || echo "It didn't build (see capture-helper-log.txt); recordings use the usual recorder."
fi
echo "Opening ProtoArt Reel from source…"
nohup node_modules/.bin/electron app > /dev/null 2>&1 &
sleep 2
osascript -e 'tell application "Terminal" to close (every window whose name contains "Run Reel from source")' > /dev/null 2>&1 &
exit 0
