#!/bin/bash
# Double-click once (before making a DMG) to lock the exact versions of every Python package Reel's add-ons use
# (Kitten voices, word-for-word transcription, sound separation). Reads the ones installed on this Mac and writes
# app/ai/locks/*.txt; from then on every Mac that presses GET gets those same versions, nothing newer, so a package
# released tomorrow can't change or break them. Nothing is uploaded; nothing is installed unless an add-on isn't
# installed here yet (then it is skipped: press its GET button in Reel first, and run this again).
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
exec > >(tee "$ROOT/lock-log.txt") 2>&1
SUPPORT="$HOME/Library/Application Support/ProtoArt Reel"
OUT="$ROOT/app/ai/locks"
mkdir -p "$OUT"
done_any=0
lock() { # <name> <folder> <what>
  local py="$SUPPORT/$2/python/bin/python"
  if [ ! -x "$py" ]; then echo "• $3: not installed on this Mac, skipped (press its GET button in Reel, then run this again)"; return; fi
  # name==version for every package, without the add-on itself (it comes from a pinned commit) or pip's own tools
  "$py" -I -m pip freeze --all 2>/dev/null \
    | grep -E '^[A-Za-z0-9_.-]+==[^ ]+$' \
    | grep -viE '^(pip|setuptools|wheel|kittenml|kittentts|crisperwhisper|mlx-audio|mlx_audio)==' \
    | LC_ALL=C sort -f > "$OUT/$1.txt.new"
  local n; n=$(wc -l < "$OUT/$1.txt.new" | tr -d ' ')
  if [ "$n" -lt 3 ]; then rm -f "$OUT/$1.txt.new"; echo "• $3: couldn't read its packages, skipped"; return; fi
  { echo "# $3: package versions locked $(date +%Y-%m-%d) from a working install (Python $("$py" -c 'import sys;print("%d.%d"%sys.version_info[:2])'))"; cat "$OUT/$1.txt.new"; } > "$OUT/$1.txt"
  rm -f "$OUT/$1.txt.new"
  echo "• $3: $n packages locked"
  done_any=1
}
echo "== Locking the add-ons' package versions"
lock kitten "Kitten" "Kitten voices"
lock verbatim "Verbatim Speech" "Word-for-word transcription"
lock ghost "Sound Separation" "Sound separation"
echo
[ "$done_any" = 1 ] && echo "STATUS: DONE. The locks are in app/ai/locks; make the DMG as usual." || echo "STATUS: nothing locked (none of the add-ons is installed on this Mac yet)."
[ -t 0 ] && read -r -p "Press Return to close this window." _
