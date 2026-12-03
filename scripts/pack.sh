#!/usr/bin/env bash
# Builds store-ready zips in dist/.
set -euo pipefail
cd "$(dirname "$0")/.."
./scripts/sync.sh
mkdir -p dist
for b in chrome edge firefox; do
  rm -f "dist/ai-navigator-$b.zip"
  (cd "$b" && zip -qr "../dist/ai-navigator-$b.zip" . -x '.*')
done
ls -la dist
