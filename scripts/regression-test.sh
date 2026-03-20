#!/bin/bash
# ═══════════════════════════════════════════════════
# Regression Test — JSON baseline 对比
#
# 用法：
#   ./scripts/regression-test.sh          # 重新生成 + 对比 baseline
#   ./scripts/regression-test.sh --init   # 初始化 baseline（首次使用）
# ═══════════════════════════════════════════════════

set -e
cd "$(dirname "$0")/.."

BASELINE_DIR="output/baseline"
EXCALIDRAW_DIR="output/excalidraw"

if [ "$1" = "--init" ]; then
  echo "初始化 baseline..."
  rm -rf "$BASELINE_DIR"
  mkdir -p "$BASELINE_DIR"
  cp "$EXCALIDRAW_DIR"/*.excalidraw "$BASELINE_DIR/"
  COUNT=$(ls "$BASELINE_DIR"/*.excalidraw 2>/dev/null | wc -l | tr -d ' ')
  echo "✅ $COUNT 个文件已存入 $BASELINE_DIR"
  exit 0
fi

if [ ! -d "$BASELINE_DIR" ] || [ -z "$(ls "$BASELINE_DIR"/*.excalidraw 2>/dev/null)" ]; then
  echo "❌ baseline 目录为空，请先运行: ./scripts/regression-test.sh --init"
  exit 1
fi

# 1. 重新生成全部
echo "▸ [1/2] 重新生成所有 excalidraw..."
node output/layout-render.js > /dev/null 2>&1
for gen in gantt timeline barchart mindmap milestone stepper cardgrid matrix table profile layered; do
  node generators/$gen.js > /dev/null 2>&1
done

# 2. 对比
echo "▸ [2/2] 对比 baseline..."
CHANGED=0
UNCHANGED=0
NEW=0
CHANGED_FILES=()

for f in "$EXCALIDRAW_DIR"/*.excalidraw; do
  name=$(basename "$f")
  baseline="$BASELINE_DIR/$name"

  if [ ! -f "$baseline" ]; then
    NEW=$((NEW + 1))
    echo "  🆕 $name (新增)"
    continue
  fi

  if diff -q "$baseline" "$f" > /dev/null 2>&1; then
    UNCHANGED=$((UNCHANGED + 1))
  else
    CHANGED=$((CHANGED + 1))
    CHANGED_FILES+=("$name")
    # 统计差异行数
    DIFF_LINES=$(diff "$baseline" "$f" | grep "^[<>]" | wc -l | tr -d ' ')
    echo "  📝 $name (${DIFF_LINES} 行差异)"
  fi
done

# 检查 baseline 中有但 excalidraw 中没有的文件（被删除）
for f in "$BASELINE_DIR"/*.excalidraw; do
  name=$(basename "$f")
  if [ ! -f "$EXCALIDRAW_DIR/$name" ]; then
    echo "  🗑️  $name (已删除)"
  fi
done

# 报告
echo ""
echo "═══════════════════════════════════════════════"
echo " Regression: $CHANGED changed, $UNCHANGED unchanged, $NEW new"
echo "═══════════════════════════════════════════════"

if [ $CHANGED -gt 0 ]; then
  echo ""
  echo "变更的文件："
  for f in "${CHANGED_FILES[@]}"; do
    echo "  - $f"
  done
  echo ""
  echo "确认变更 OK 后，运行: ./scripts/regression-test.sh --init 更新 baseline"
fi
