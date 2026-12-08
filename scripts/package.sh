#!/usr/bin/env bash
# Build the Chrome Web Store zip. Manifest must sit at the zip root.
# Excludes the demo page, docs, store images, and this script.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

version="$(python3 -c 'import json; print(json.load(open("manifest.json"))["version"])')"
mkdir -p dist
out="dist/InputOverlay-v${version}.zip"
rm -f "$out"

zip -r "$out" \
  manifest.json \
  background.js \
  content \
  popup \
  shared \
  icons \
  -x '*.DS_Store' -x '*Thumbs.db'

echo "Wrote $out"
unzip -l "$out"
