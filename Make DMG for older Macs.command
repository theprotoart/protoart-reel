#!/bin/bash
# Double-click to make the installer for Intel Macs on macOS 12 (Monterey) or 13 (Ventura):
# dist/ProtoArt-Reel-<version>-Intel-macOS12.dmg. The first time it downloads Electron 43 for Intel
# (about 125 MB, checked against its published checksum). Your own app next to this file isn't touched.
cd "$(dirname "$0")"
exec bash "./Make DMG for friends.command" --older-macs
