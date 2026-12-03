#!/usr/bin/env bash
# Copies the shared source (shared/) into each browser folder.
set -euo pipefail
cd "$(dirname "$0")/.."
for b in chrome edge firefox; do
  cp shared/*.html shared/*.css shared/*.js "$b/"
  mkdir -p "$b/icons" && cp shared/icons/*.png "$b/icons/"
done
echo "Synced shared/ -> chrome, edge, firefox"
