/**
 * 精确文字宽度测量 — 基于 opentype.js + Excalidraw 真实字体
 *
 * 字体映射（与 Excalidraw 一致）：
 *   fontFamily=1 → Virgil (手写体)
 *   fontFamily=2 → Liberation Sans (Helvetica 指标兼容替代)
 *   fontFamily=3 → Cascadia Code (等宽)
 *
 * 设计：
 *   - 懒加载：首次调用时加载字体，之后缓存
 *   - 优雅降级：字体文件不存在时回退旧的启发式估算
 *   - 同步接口：与 estimateTextWidth 签名兼容
 */

const fs = require('fs');
const path = require('path');

const FONTS_DIR = path.join(__dirname, '..', 'fonts');

// 字体文件名映射
const FONT_FILES = {
  1: 'Virgil-Regular.ttf',
  2: 'LiberationSans-Regular.ttf',
  3: 'CascadiaCode-Regular.ttf',
};

// 缓存：fontFamily → opentype.Font 对象
let _fonts = null;
let _loadAttempted = false;

/**
 * 懒加载所有字体。成功返回 true，失败返回 false（之后走 fallback）。
 */
function _ensureFonts() {
  if (_fonts) return true;
  if (_loadAttempted) return false;
  _loadAttempted = true;

  let opentype;
  try {
    opentype = require('opentype.js');
  } catch {
    return false;
  }

  _fonts = {};
  for (const [family, file] of Object.entries(FONT_FILES)) {
    const p = path.join(FONTS_DIR, file);
    if (!fs.existsSync(p)) {
      _fonts = null;
      return false;
    }
    try {
      _fonts[family] = opentype.loadSync(p);
    } catch {
      _fonts = null;
      return false;
    }
  }
  return true;
}

/**
 * 判断字符是否为 CJK（中日韩统一表意文字 + 全角标点 + 假名等）
 * 浏览器遇到主字体缺 glyph 的 CJK 字符时会 fallback 到系统 CJK 字体（PingFang / Noto）
 * CJK 全角字符宽度非常统一，≈ 1.0 × fontSize
 */
function _isCJKOrFullWidth(code) {
  return (
    (code >= 0x2E80 && code <= 0x9FFF) ||   // CJK 部首 + 统一表意文字
    (code >= 0x3000 && code <= 0x303F) ||   // CJK 符号与标点
    (code >= 0x3040 && code <= 0x309F) ||   // 平假名
    (code >= 0x30A0 && code <= 0x30FF) ||   // 片假名
    (code >= 0xF900 && code <= 0xFAFF) ||   // CJK 兼容表意文字
    (code >= 0xFE30 && code <= 0xFE4F) ||   // CJK 兼容形式
    (code >= 0xFF00 && code <= 0xFF60) ||   // 全角 ASCII + 全角标点
    (code >= 0xFFE0 && code <= 0xFFE6) ||   // 全角符号
    (code >= 0x20000 && code <= 0x2A6DF) || // CJK 扩展 B
    (code >= 0x2A700 && code <= 0x2CEAF)    // CJK 扩展 C/D/E/F
  );
}

/**
 * 使用 opentype.js 精确测量文字宽度（像素）
 *
 * 策略：逐字符测量
 *   - 字体有 glyph → 用 opentype 精确测量
 *   - 字体无 glyph + CJK → fontSize × 1.0（全角宽度，与系统 CJK 字体一致）
 *   - 字体无 glyph + 其他 → fontSize × 0.6（保守估算）
 *
 * @param {string} str - 文本内容
 * @param {number} fontSize - 字号（px）
 * @param {number} fontFamily - Excalidraw fontFamily ID (1/2/3)
 * @returns {number|null} 精确宽度，字体不可用时返回 null
 */
function measureTextWidth(str, fontSize, fontFamily) {
  if (!_ensureFonts()) return null;
  const font = _fonts[fontFamily] || _fonts[1];
  const scale = fontSize / font.unitsPerEm;
  let width = 0;

  for (const ch of str) {
    const code = ch.codePointAt(0);
    const glyph = font.charToGlyph(ch);

    // glyph.index === 0 → .notdef → 字体不包含此字符
    if (glyph.index === 0) {
      width += _isCJKOrFullWidth(code) ? fontSize : fontSize * 0.6;
    } else {
      width += glyph.advanceWidth * scale;
    }
  }

  return width;
}

/**
 * 启发式估算（旧逻辑，作为 fallback）
 */
function heuristicTextWidth(str, fontSize) {
  let w = 0;
  for (const ch of str) {
    w += ch.charCodeAt(0) > 127 ? fontSize : fontSize * 0.6;
  }
  return w;
}

/**
 * 对外统一接口：优先精确测量，回退启发式
 *
 * @param {string} str - 文本内容
 * @param {number} fontSize - 字号（px）
 * @param {number} [fontFamily] - Excalidraw fontFamily ID (1/2/3)，不传则由调用方默认值决定
 * @returns {number} 文本宽度（px）
 */
function estimateTextWidth(str, fontSize, fontFamily) {
  if (fontFamily != null) {
    const precise = measureTextWidth(str, fontSize, fontFamily);
    if (precise != null) return precise;
  }
  // 无 fontFamily 或字体加载失败 → heuristic
  // 注意：如果传了 fontFamily 但字体加载失败，也走这里
  return heuristicTextWidth(str, fontSize);
}

/**
 * 判断精确测量是否可用
 */
function isPreciseMeasureAvailable() {
  return _ensureFonts();
}

/**
 * 重置字体缓存（测试用）
 */
function resetFontCache() {
  _fonts = null;
  _loadAttempted = false;
}

module.exports = {
  measureTextWidth,
  heuristicTextWidth,
  estimateTextWidth,
  isPreciseMeasureAvailable,
  resetFontCache,
};
