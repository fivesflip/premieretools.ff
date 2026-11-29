#!/bin/bash
# Edit Tools for Premiere Pro – installer (macOS)
#   curl -fsSL https://raw.githubusercontent.com/fivesflip/premieretools.ff/main/install.sh | bash
#   … | bash -s -- --enhance     also sets up Interview Enhance (ffmpeg + Python environment)
set -euo pipefail

REPO="fivesflip/premieretools.ff"
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/com.fivesflip.edittools"
VENV="$HOME/Library/Application Support/EditTools/venv"
ENHANCE=0
[ "${1:-}" = "--enhance" ] && ENHANCE=1

[ "$(uname)" = "Darwin" ] || { echo "Nur macOS wird unterstützt."; exit 1; }
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

if [ -d "$DEST/.git" ]; then
  echo "• $DEST ist ein Git-Checkout – aktualisiere mit git pull"
  git -C "$DEST" pull --ff-only
else
  echo "• Lade Edit Tools …"
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  curl -fsSL "https://codeload.github.com/$REPO/tar.gz/refs/heads/main" -o "$TMP/main.tgz"
  mkdir -p "$TMP/src" "$DEST"
  tar -xzf "$TMP/main.tgz" -C "$TMP/src" --strip-components 1
  ditto "$TMP/src" "$DEST"
  echo "• Installiert nach $DEST"
fi

# Unsigned CEP extensions only load with PlayerDebugMode (per CSXS version).
for v in 11 12; do defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1; done
echo "• PlayerDebugMode für CSXS 11/12 gesetzt"

if [ "$ENHANCE" = 1 ]; then
  command -v brew >/dev/null || { echo "Homebrew fehlt: https://brew.sh installieren, dann erneut ausführen."; exit 1; }
  command -v ffmpeg >/dev/null || brew install ffmpeg
  PY="$(command -v python3.11 || true)"
  if [ -z "$PY" ]; then brew install python@3.11; PY="$(brew --prefix python@3.11)/bin/python3.11"; fi
  echo "• Richte Python-Umgebung für Interview Enhance ein (dauert ein paar Minuten) …"
  mkdir -p "$(dirname "$VENV")"
  "$PY" -m venv "$VENV"
  "$VENV/bin/pip" install --quiet --upgrade pip
  "$VENV/bin/pip" install --quiet -r "$DEST/tools/requirements.txt"
  echo "• Interview Enhance bereit"
fi

echo
echo "Fertig. Premiere Pro neu starten → Fenster › Erweiterungen › Edit Tools."
echo "Shortcut: Bearbeiten › Tastaturbefehle › „Edit Tools: Warp Stabilizer“ auf Cmd+4 legen."
