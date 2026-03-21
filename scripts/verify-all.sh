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

# ─── Step 4: Visual quality scan ───
echo ""
echo "▸ [4/5] Visual quality scan (箭头交叉/穿越检测)"
TOTAL=$((TOTAL + 1))
QUALITY_OUTPUT=$(node -e "
const fs = require('fs'), path = require('path');
const { checkQuality } = require('./lib/validate-output');
const dir = 'output/excalidraw';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.excalidraw'));
let totalCross = 0, totalPierce = 0, badFiles = [];
files.forEach(f => {
  const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const r = checkQuality(data.elements);
  const cross = r.warnings.filter(w => w.startsWith('箭头交叉'));
  const pierce = r.warnings.filter(w => w.startsWith('箭头穿越'));
  if (cross.length || pierce.length) {
    const cn = cross.length ? parseInt(cross[0].match(/\d+/)[0]) : 0;
    const pn = pierce.length ? parseInt(pierce[0].match(/\d+/)[0]) : 0;
    totalCross += cn; totalPierce += pn;
    badFiles.push(f.replace('.excalidraw','') + ' (' + cn + ' cross, ' + pn + ' pierce)');
  }
});
if (badFiles.length === 0) {
  console.log('PASS|0|0|0');
} else {
  console.log('WARN|' + badFiles.length + '|' + totalCross + '|' + totalPierce);
  badFiles.forEach(f => console.log('  ⚠️  ' + f));
}
" 2>&1)

QUALITY_STATUS=$(echo "$QUALITY_OUTPUT" | head -1 | cut -d'|' -f1)
QUALITY_FILES=$(echo "$QUALITY_OUTPUT" | head -1 | cut -d'|' -f2)
QUALITY_CROSS=$(echo "$QUALITY_OUTPUT" | head -1 | cut -d'|' -f3)
QUALITY_PIERCE=$(echo "$QUALITY_OUTPUT" | head -1 | cut -d'|' -f4)

if [ "$QUALITY_STATUS" = "PASS" ]; then
  echo "  ✅ No arrow crossing/piercing issues"
  PASS=$((PASS + 1))
else
  echo "  ⚠️  ${QUALITY_FILES} files with issues (${QUALITY_CROSS} crossings, ${QUALITY_PIERCE} piercings)"
  echo "$QUALITY_OUTPUT" | tail -n +2
  # warning 不阻断，但记录
  PASS=$((PASS + 1))
fi

# ─── Step 5: Guard check ───
echo ""
echo "▸ [5/5] Guard check (新增同步)"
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
