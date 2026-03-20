#!/bin/bash
# ═══════════════════════════════════════════════════
# Guard Check — 新增 generator/原子/组件的同步检查
#
# 检查：每个 generator 是否有对应的 validate 规则、
#       fidelity 规则、SKILL.md 示例、capabilities 文档
# ═══════════════════════════════════════════════════

set -e
cd "$(dirname "$0")/.."

PASS=0
FAIL=0
ERRORS=()

# ─── 1. Generator 同步检查 ───
echo "▸ Generator 同步检查"

# 从 generators/ 目录获取所有 generator 类型
for gen_file in generators/*.js; do
  type=$(basename "$gen_file" .js)

  # 检查 validate.js 中有 config 校验规则（方法名或字符串形式）
  if grep -qE "(^  $type|\"$type\"|'$type')" lib/validate.js 2>/dev/null; then
    v_status="✅"
  else
    v_status="❌"
    ERRORS+=("  $type: lib/validate.js 中无 config 校验规则")
    FAIL=$((FAIL + 1))
  fi

  # 检查 validate-output.js 中有 fidelity 规则（方法名或字符串形式）
  if grep -qE "(^  $type|\"$type\"|'$type')" lib/validate-output.js 2>/dev/null; then
    f_status="✅"
  else
    f_status="❌"
    ERRORS+=("  $type: lib/validate-output.js 中无 fidelity 规则")
    FAIL=$((FAIL + 1))
  fi

  # 检查 SKILL.md 中有该 generator 的提及
  if grep -qi "$type" SKILL.md 2>/dev/null; then
    s_status="✅"
  else
    s_status="❌"
    ERRORS+=("  $type: SKILL.md 中无提及")
    FAIL=$((FAIL + 1))
  fi

  # 检查 capabilities 文档
  cap_found=false
  for cap_file in docs/*capabilities*.md; do
    if grep -qi "$type" "$cap_file" 2>/dev/null; then
      cap_found=true
      break
    fi
  done
  if $cap_found; then
    c_status="✅"
  else
    c_status="❌"
    ERRORS+=("  $type: 无 capabilities 文档覆盖")
    FAIL=$((FAIL + 1))
  fi

  echo "  $type: validate=$v_status fidelity=$f_status skill=$s_status caps=$c_status"
  [ "$v_status" = "✅" ] && [ "$f_status" = "✅" ] && [ "$s_status" = "✅" ] && [ "$c_status" = "✅" ] && PASS=$((PASS + 1))
done

# ─── 2. 原子层同步检查 ───
echo ""
echo "▸ 原子层同步检查 (lib/elements.js → docs/atoms.md)"

# 提取 elements.js 的 module.exports
EXPORTED=$(node -e "
  const src = require('fs').readFileSync('lib/elements.js', 'utf8');
  const m = src.match(/module\.exports\s*=\s*\{([^}]+)\}/);
  if (m) {
    const names = m[1].split(',').map(s => s.trim()).filter(s => s && !s.includes(':'));
    console.log(names.join('\n'));
  }
" 2>/dev/null)

for fn in $EXPORTED; do
  # 跳过工具函数（非形状原子）
  case "$fn" in
    resetSeed|setStyle|setTheme|isDark|themeColor|getColor|getStyle|getTheme|wrapExcalidraw|seed|VALID_COLORS|COLORS|getRegisteredTypes) continue ;;
  esac

  if grep -q "$fn" docs/atoms.md 2>/dev/null; then
    echo "  $fn: ✅ docs/atoms.md"
  else
    echo "  $fn: ❌ docs/atoms.md 中无说明"
    ERRORS+=("  原子 $fn: docs/atoms.md 中无说明")
    FAIL=$((FAIL + 1))
  fi
done

# ─── 报告 ───
echo ""
if [ ${#ERRORS[@]} -gt 0 ]; then
  echo "═══════════════════════════════════════════════"
  echo " Guard Check: $FAIL issues found"
  echo "═══════════════════════════════════════════════"
  for err in "${ERRORS[@]}"; do
    echo "$err"
  done
  exit 1
else
  echo "═══════════════════════════════════════════════"
  echo " Guard Check: All synced ✅"
  echo "═══════════════════════════════════════════════"
  exit 0
fi
