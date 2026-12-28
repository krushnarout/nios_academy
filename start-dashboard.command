#!/bin/bash
# Starts the dashboard and opens it in the browser. Keep this window open: closing it stops the dashboard.
cd "$(dirname "$0")" || exit 1
if [ ! -f .next/BUILD_ID ]; then
  echo "The dashboard isn't installed yet. Double-click install-mac.command first."
  read -rp "Press Enter to close."
  exit 1
fi
node scripts/open-when-ready.mjs &
npm start
