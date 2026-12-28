#!/bin/bash
# Double-click on the developer's Mac: makes "nios-dashboard.zip" on the Desktop to copy to the office laptop.
# Leaves out what the laptop rebuilds itself (node_modules, .next) and this computer's own data (.data).
# The zip contains .env.local (staff password + Google key): copy it by pen drive, then delete it.
dir="$(cd "$(dirname "$0")" && pwd)" || exit 1
name="$(basename "$dir")"
cd "$dir/.." || exit 1
out="$HOME/Desktop/nios-dashboard.zip"
rm -f "$out"
zip -qr "$out" "$name" -x "$name/node_modules/*" "$name/.next/*" "$name/.git/*" "$name/.github/*" "$name/tsconfig.tsbuildinfo" "$name/.data/*" "$name/.playwright-mcp/*" "$name/.DS_Store" "$name/*/.DS_Store"
echo "Made $out ($(du -h "$out" | cut -f1)). Copy it to the office laptop by pen drive."
read -rp "Press Enter to close."
