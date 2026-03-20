#!/bin/bash
# ═══════════════════════════════════════════════════
# E2E 验证：生成 → 渲染 → 检查
#
# 用法：
#   ./scripts/verify-all.sh          # 全量验证
#   ./scripts/verify-all.sh --render # 全量验证 + 重新渲染 PNG
#   ./scripts/verify-all.sh --quick  # 仅生成，不渲染
# ═══════════════════════════════════════════════════

set -e
cd "$(dirname "$0")/.."

RENDER=false
QUICK=false
[[ "$1" == "--render" ]] && RENDER=true
[[ "$1" == "--quick" ]] && QUICK=true

PASS=0
FAIL=0
MISSING_PNG=0
TOTAL=0

echo "═══════════════════════════════════════════════"
echo " E2E Verification — $(date '+%Y-%m-%d %H:%M')"
echo "═══════════════════════════════════════════════"
echo ""

# ─── Step 1: Flowchart layout engine ───
echo "▸ [1/3] Flowchart layout engine (layout-render.js)"
if node output/layout-render.js 2>&1 | tail -1 | grep -q "All routing specs passed"; then
  echo "  ✅ All routing specs passed"
  PASS=$((PASS + 1))
else
  echo "  ❌ Routing specs FAILED"
  FAIL=$((FAIL + 1))
fi
TOTAL=$((TOTAL + 1))

# ─── Step 2: All generators ───
echo ""
echo "▸ [2/3] Config-driven generators"

for gen in gantt timeline barchart mindmap milestone stepper cardgrid matrix table profile layered; do
  output=$(node generators/$gen.js 2>&1)
  count=$(echo "$output" | wc -l | tr -d ' ')
  errors=$(echo "$output" | grep -i "error\|fail\|exception" | head -3)

  if [ -z "$errors" ]; then
    echo "  ✅ $gen: $count configs"
    PASS=$((PASS + 1))
  else
    echo "  ❌ $gen: ERROR"
    echo "     $errors"
    FAIL=$((FAIL + 1))
  fi
  TOTAL=$((TOTAL + 1))
done

# ─── Step 3: Render check ───
echo ""
echo "▸ [3/3] Render verification"

for f in output/excalidraw/*.excalidraw; do
  name=$(basename "$f" .excalidraw)
  png="output/png/${name}.png"

  if [ "$RENDER" = true ]; then
    cd render
    uv run python render_excalidraw.py "../$f" --output "../$png" --scale 2 >/dev/null 2>&1
    cd ..
  fi

  if [ ! -f "$png" ]; then
    MISSING_PNG=$((MISSING_PNG + 1))
    [ "$QUICK" = false ] && echo "  ⚠️  Missing PNG: $name"
  fi
done

EXCALIDRAW_COUNT=$(ls output/excalidraw/*.excalidraw 2>/dev/null | wc -l | tr -d ' ')
PNG_COUNT=$(ls output/png/*.png 2>/dev/null | wc -l | tr -d ' ')

echo "  📊 .excalidraw files: $EXCALIDRAW_COUNT"
echo "  📊 .png files: $PNG_COUNT"
[ "$MISSING_PNG" -gt 0 ] && echo "  ⚠️  Missing PNGs: $MISSING_PNG"
[ "$MISSING_PNG" -eq 0 ] && echo "  ✅ All excalidraw files have PNG renders"

# ─── Step 4: Guard check ───
echo ""
echo "▸ [4/4] Guard check (新增同步)"
TOTAL=$((TOTAL + 1))
if ./scripts/guard-check.sh 2>&1 | tail -3 | grep -q "All synced"; then
  echo "  ✅ All generators/atoms synced"
  PASS=$((PASS + 1))
else
  echo "  ❌ Guard check FAILED — run ./scripts/guard-check.sh for details"
  FAIL=$((FAIL + 1))
fi

# ─── Report ───
echo ""
echo "═══════════════════════════════════════════════"
echo " Results: $PASS passed, $FAIL failed (of $TOTAL checks)"
echo " Files: $EXCALIDRAW_COUNT .excalidraw, $PNG_COUNT .png"
[ "$MISSING_PNG" -gt 0 ] && echo " Missing renders: $MISSING_PNG"
echo "═══════════════════════════════════════════════"

[ "$FAIL" -gt 0 ] && exit 1
exit 0
