#!/bin/bash
# 一键生成 + 渲染所有 Excalidraw 图表
set -e

SKILL_DIR="$(cd "$(dirname "$0")" && pwd)"
RENDER="$SKILL_DIR/render/render_excalidraw.py"
EXCALIDRAW_DIR="$SKILL_DIR/output/excalidraw"
PNG_DIR="$SKILL_DIR/output/png"

mkdir -p "$EXCALIDRAW_DIR" "$PNG_DIR"

echo "=== Generating .excalidraw ==="
for gen in gantt timeline flowchart layered barchart mindmap milestone stepper cardgrid matrix table profile; do
  script="$SKILL_DIR/generators/${gen}.js"
  if [ -f "$script" ]; then
    node "$script" 2>&1 | sed "s/^/  /"
  fi
done

echo ""
echo "=== Rendering PNGs ==="
cd "$(dirname "$RENDER")"
for f in "$EXCALIDRAW_DIR/"*.excalidraw; do
  [ -f "$f" ] || continue
  name="$(basename "$f" .excalidraw)"
  echo "  ${name}..."
  uv run python "$RENDER" "$f" > /dev/null 2>&1
  # render_excalidraw.py outputs .png next to .excalidraw, move to png/
  if [ -f "$EXCALIDRAW_DIR/${name}.png" ]; then
    mv "$EXCALIDRAW_DIR/${name}.png" "$PNG_DIR/"
  fi
done

echo ""
echo "Done."
echo "  .excalidraw → $EXCALIDRAW_DIR/"
echo "  .png        → $PNG_DIR/"
ls -1 "$PNG_DIR/"*.png 2>/dev/null | wc -l | xargs -I{} echo "  {} PNG files"
