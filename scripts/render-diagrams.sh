#!/bin/bash
# render-diagrams.sh
#
# What it does: turns every diagram written as text (docs/diagrams/*.mmd, Mermaid syntax)
# into a picture: an SVG (sharp at any size, for Figma and the website) and a PNG at 2x
# (for Word documents and slides). All diagrams share one look from mermaid-config.json,
# which uses the system's own colours and font.
#
# Run: bash scripts/render-diagrams.sh
# Needs: Node (npx) and Google Chrome. The pinned tool version keeps results repeatable.
set -euo pipefail
cd "$(dirname "$0")/../docs/diagrams"
export PUPPETEER_SKIP_DOWNLOAD=true          # use the installed Chrome, do not download another
MMDC=(npx -y @mermaid-js/mermaid-cli@11.4.2 -c mermaid-config.json -p puppeteer-config.json -b white -w 1400)
# -w 1400: lay diagrams out 1400 px wide (default 800 squeezes wide diagrams into tiny text)
mkdir -p out
count=0
shopt -s nullglob
for file in *.mmd; do
  name="${file%.mmd}"
  "${MMDC[@]}" -i "$file" -o "out/$name.svg" >/dev/null
  "${MMDC[@]}" -i "$file" -o "out/$name.png" -s 2 >/dev/null
  echo "  rendered $name"
  count=$((count + 1))
done
echo "Rendered $count diagrams"
