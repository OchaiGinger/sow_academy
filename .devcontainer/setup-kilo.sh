#!/usr/bin/env bash
set -euo pipefail

CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/kilo"
mkdir -p "$CONFIG_DIR"

cat > "$CONFIG_DIR/kilo.jsonc" <<'JSON'
{
  "$schema": "https://kilo.ai",
  "model": "kilo/kilo-auto/free",
  "permission": "ask",
  "formatter": true,
  "lsp": true,
  "snapshot": false
}
JSON
echo "Wrote $CONFIG_DIR/kilo.jsonc using kilo/kilo-auto/free"
