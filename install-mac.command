#!/bin/bash
# Double-click to install, or to install an update. Does everything: settings, download, build, shortcuts.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed yet."
  echo "1. The Node.js website opens now. Download the LTS version (macOS Installer) and install it."
  echo "2. Then double-click install-mac.command again."
  open "https://nodejs.org"
  read -rp "Press Enter to close."
  exit 1
fi
node scripts/install.mjs
read -rp "Press Enter to close."
