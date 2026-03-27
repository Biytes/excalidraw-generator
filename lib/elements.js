/**
 * Excalidraw 元素工厂 — Composition Engine 原子层
 *
 * 提供：元素构造函数、颜色预设、seed 管理、文件包装、文本测量、分组 ID
 *
 * v2 变更 (2026-03-17):
 * - 所有元素支持 groupIds 参数（资产化基础）
 * - 新增 pill 形状（胶囊/超大圆角矩形）
 * - 修复 diamond/arrow/ellipse 的 falsy bug
 * - 新增 estimateTextWidth 共享工具函数
 * - 新增 genGroupId 组件分组 ID 生成器
 * - resetSeed 同时重置 groupSeq
 */

// ─── 风格模式 ───
// 'sketch' = 手绘风（默认），'formal' = 正式棱角分明
let _style = 'sketch';
function setStyle(s) { _style = s === 'formal' ? 'formal' : 'sketch'; }
function getStyle() { return _style; }
function _r() { return _style === 'formal' ? 0 : 1; }      // roughness
function _f() { return _style === 'formal' ? 2 : 3; }      // fontFamily: 2=Helvetica, 3=Cascadia
function _rn() { return _style === 'formal' ? null : { type: 3 }; } // roundness: null=sharp, type3=round

// ─── 主题模式 ───
// 'light'（默认）或 'dark'
let _theme = 'light';
function setTheme(t) { _theme = t === 'dark' ? 'dark' : 'light'; }
function getTheme() { return _theme; }
function isDark() { return _theme === 'dark'; }

// ─── 配色主题 ───
// 21 套配色方案，通过 setColorTheme() 切换
const { getPalette, listPalettes, PALETTE_NAMES } = require('./palettes');

let _colorTheme = 'default';
function setColorTheme(name) { _colorTheme = (name && PALETTE_NAMES.includes(name)) ? name : 'default'; }
function getColorTheme() { return _colorTheme; }

// 主题感知的中性色（坐标轴、标签、网格线等）
function themeColor(role) {
  const map = {
    light: {
      bg: '#ffffff',            // 画布背景
      title: '#1e1e1e',         // 标题
      subtitle: '#64748b',      // 副标题
      label: '#495057',         // 行标签、X轴标签
      labelSecondary: '#555',   // 次级标签（group描述）
      muted: '#868e96',         // 次要文字（月份、日期、图例）
      axis: '#dee2e6',          // 坐标轴（粗线）
      axisStrong: '#999',       // 强调轴线（水平分割线）
      grid: '#f1f3f5',          // 网格线（最淡）
      gridStrong: '#aaa',       // 月份竖虚线（中等）
      gridWeak: '#ddd',         // 周网格虚线（淡）
      separator: '#ccc',        // 组间分隔线
      groupBand: '#e8edf4',     // 甘特 group 色带
      todayLine: '#fa5252',     // Today 线
      todayText: '#fa5252',     // Today 文字
      legendBg: '#f8f9fa',      // 图例背景
      legendBorder: '#868e96',  // 图例边框
      groupBgEven: '#f1f3f5',   // 组行背景（偶数）
      groupBgOdd: '#ffffff',    // 组行背景（奇数）
      colDot: '#495057',        // 列顶部圆点
      colLabel: '#333',         // 列标签（月份）
      colDesc: '#999',          // 列描述
    },
    dark: {
      bg: '#191919',
      title: '#f0f0f0',
      subtitle: '#a0b0c0',
      label: '#d0d8e0',
      labelSecondary: '#b0bcc8',
      muted: '#90a0b0',
      axis: '#3a3a3a',
      axisStrong: '#555',
      grid: '#2a2a2a',
      gridStrong: '#444',
      gridWeak: '#333',
      separator: '#3a3a3a',
      groupBand: '#1e2530',
      todayLine: '#ff6b6b',
      todayText: '#ff6b6b',
      legendBg: '#252525',
      legendBorder: '#4a4a4a',
      groupBgEven: '#222222',
      groupBgOdd: '#191919',
      colDot: '#90a0b0',
      colLabel: '#e0e0e0',
      colDesc: '#708090',
    },
  };
  return map[_theme][role] || map.light[role];
}

// ─── Seed 管理 ───
let _seed = 10000;
const seed = () => _seed++;
// resetSeed 重置生成状态（seed/style/theme/groupSeq），但不重置 colorTheme
// colorTheme 是从 config 传入的外部输入，由 setColorTheme 独立控制
const resetSeed = () => { _seed = 10000; _style = 'sketch'; _theme = 'light'; _groupSeq = 1; };

// ─── 分组 ID 生成器（compound component 用）───
let _groupSeq = 1;
function genGroupId(prefix) {
  return `${prefix || 'g'}_${_groupSeq++}`;
}

// ─── 文本宽度测量（精确 opentype.js + CJK 回退）───
// 精确模式：加载 Excalidraw 真实字体(Virgil/Liberation/Cascadia)，逐字符 glyph 测量
// CJK 回退：字体无 glyph 的 CJK 字符用 1.0×fontSize（全角标准宽度）
// 降级模式：字体文件缺失时回退旧的 0.6/1.0 启发式
const _textMeasure = require('./text-measure');

function estimateTextWidth(str, fontSize, fontFamily) {
  return _textMeasure.estimateTextWidth(str, fontSize, fontFamily != null ? fontFamily : _f());
}

// ─── 颜色预设 ───
const COLORS_LIGHT = {
  blue:    { stroke: '#1971c2', bg: '#d0ebff', bgLight: '#e8f2fc', text: '#1971c2' },
  green:   { stroke: '#2f9e44', bg: '#d8f5a2', bgLight: '#e0f5e4', text: '#2f9e44' },
  orange:  { stroke: '#e8590c', bg: '#ffe8cc', bgLight: '#fef0e0', text: '#e8590c' },
  purple:  { stroke: '#6741d9', bg: '#e5dbff', bgLight: '#f0e8ff', text: '#6741d9' },
  teal:    { stroke: '#1098ad', bg: '#c3fae8', bgLight: '#e0f8f5', text: '#1098ad' },
  red:     { stroke: '#e03131', bg: '#ffc9c9', bgLight: '#fee8e8', text: '#e03131' },
  yellow:  { stroke: '#e67700', bg: '#fff3bf', bgLight: '#fff8dd', text: '#e67700' },
  gray:    { stroke: '#868e96', bg: '#e9ecef', bgLight: '#f2f2f2', text: '#868e96' },
  done:    { stroke: '#adb5bd', bg: '#ced4da', bgLight: '#e9ecef', text: '#495057' },
  active:  { stroke: '#2f9e44', bg: '#69db7c', bgLight: '#e0f5e4', text: '#1b4332' },
  pending: { stroke: '#e8590c', bg: '#ffa94d', bgLight: '#fef0e0', text: '#7c2d12' },
};

const COLORS_DARK = {
  blue:    { stroke: '#4dabf7', bg: '#1a3a5c', bgLight: '#142a42', text: '#74c0fc' },
  green:   { stroke: '#51cf66', bg: '#1a3d2a', bgLight: '#122d1e', text: '#8ce99a' },
  orange:  { stroke: '#ff922b', bg: '#3d2a1a', bgLight: '#2d1e12', text: '#ffc078' },
  purple:  { stroke: '#9775fa', bg: '#2d1f5e', bgLight: '#201545', text: '#b197fc' },
  teal:    { stroke: '#38d9a9', bg: '#1a3d3d', bgLight: '#122d2d', text: '#63e6be' },
  red:     { stroke: '#ff6b6b', bg: '#3d1a1a', bgLight: '#2d1212', text: '#ffa8a8' },
  yellow:  { stroke: '#ffd43b', bg: '#3d3a1a', bgLight: '#2d2a12', text: '#ffe066' },
  gray:    { stroke: '#868e96', bg: '#2a2d30', bgLight: '#222528', text: '#adb5bd' },
  done:    { stroke: '#adb5bd', bg: '#2a2d30', bgLight: '#222528', text: '#e9ecef' },
  active:  { stroke: '#51cf66', bg: '#1a3d2a', bgLight: '#122d1e', text: '#e8fce8' },
  pending: { stroke: '#ff922b', bg: '#3d2a1a', bgLight: '#2d1e12', text: '#fff0e0' },
};

// 兼容旧引用
const COLORS = COLORS_LIGHT;

function getColor(name) {
  const palette = getPalette(_colorTheme, _theme);
  return palette[name] || palette.gray;
}

// ─── 文字对比度 ───

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => {
    let c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastText(bgHex, preferredHex) {
  const bgLum = luminance(bgHex);
  const txtLum = luminance(preferredHex);
  const ratio = (Math.max(bgLum, txtLum) + 0.05) / (Math.min(bgLum, txtLum) + 0.05);
  if (ratio >= 3.5) return preferredHex;
  return bgLum > 0.4 ? '#1a1a1a' : '#ffffff';
}

// ─── 元素工厂 ───

function text(id, x, y, w, h, str, o = {}) {
  return {
    type: 'text', id, x, y, width: w, height: h,
    text: str, originalText: str,
    fontSize: o.fontSize || 12, fontFamily: o.fontFamily || _f(),
    textAlign: o.textAlign || 'center', verticalAlign: o.verticalAlign || 'top',
    baseline: o.baseline || undefined,
    strokeColor: o.color || themeColor('label'), backgroundColor: 'transparent',
    fillStyle: 'solid', strokeWidth: 1, strokeStyle: 'solid',
    roughness: 0, opacity: o.opacity !== undefined ? o.opacity : 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: o.groupIds || [], boundElements: null,
    link: null, locked: false,
    containerId: o.containerId || null, lineHeight: 1.25,
  };
}

function rect(id, x, y, w, h, o = {}) {
  return {
    type: 'rectangle', id, x, y, width: w, height: h,
    strokeColor: o.stroke || '#adb5bd', backgroundColor: o.bg || '#ced4da',
    fillStyle: o.fillStyle || 'solid',
    strokeWidth: o.strokeWidth !== undefined ? o.strokeWidth : 2,
    strokeStyle: o.strokeStyle || 'solid',
    roughness: o.roughness !== undefined ? o.roughness : _r(),
    opacity: o.opacity !== undefined ? o.opacity : 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: o.groupIds || [],
    boundElements: o.textId ? [{ id: o.textId, type: 'text' }] : null,
    link: null, locked: false, roundness: o.roundness !== undefined ? o.roundness : _rn(),
  };
}

function diamond(id, x, y, w, h, o = {}) {
  return {
    type: 'diamond', id, x, y, width: w, height: h,
    strokeColor: o.stroke || '#e8590c', backgroundColor: o.bg || '#ffe8cc',
    fillStyle: 'solid',
    strokeWidth: o.strokeWidth !== undefined ? o.strokeWidth : 2,
    strokeStyle: 'solid',
    roughness: o.roughness !== undefined ? o.roughness : _r(),
    opacity: o.opacity !== undefined ? o.opacity : 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: o.groupIds || [],
    boundElements: o.textId ? [{ id: o.textId, type: 'text' }] : null,
    link: null, locked: false, roundness: null,
  };
}

// ─── Points bounding box（arrow/line 共用）───
function _ptsBBox(pts) {
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  for (const [px, py] of pts) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  return { w: maxX - minX, h: maxY - minY };
}

function line(id, x, y, pts, o = {}) {
  const bb = _ptsBBox(pts);
  return {
    type: 'line', id, x, y,
    width: bb.w, height: bb.h,
    strokeColor: o.stroke || '#dee2e6', backgroundColor: o.bg || 'transparent',
    fillStyle: o.fillStyle || 'solid',
    strokeWidth: o.strokeWidth !== undefined ? o.strokeWidth : 2,
    strokeStyle: o.strokeStyle || 'solid',
    roughness: o.roughness !== undefined ? o.roughness : _r(),
    opacity: o.opacity !== undefined ? o.opacity : 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: o.groupIds || [], boundElements: null,
    link: null, locked: false, points: pts,
  };
}

function arrow(id, x, y, pts, o = {}) {
  const bb = _ptsBBox(pts);
  // boundElements: 箭头上的文字标签
  const boundEls = o.textId ? [{ id: o.textId, type: 'text' }] : null;
  return {
    type: 'arrow', id, x, y,
    width: bb.w, height: bb.h,
    strokeColor: o.stroke || '#1e1e1e', backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: o.strokeWidth !== undefined ? o.strokeWidth : 2,
    strokeStyle: o.strokeStyle || 'solid',
    roughness: o.roughness !== undefined ? o.roughness : _r(),
    roundness: o.roundness !== undefined ? o.roundness : null,
    opacity: o.opacity !== undefined ? o.opacity : 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: o.groupIds || [], boundElements: boundEls,
    link: null, locked: false, points: pts,
    startBinding: o.startBinding || null,
    endBinding: o.endBinding || null,
    startArrowhead: o.startArrowhead || null, endArrowhead: o.endArrowhead || 'arrow',
    lastCommittedPoint: null,
  };
}

function ellipse(id, x, y, w, h, o = {}) {
  return {
    type: 'ellipse', id, x, y, width: w, height: h,
    strokeColor: o.stroke || '#2f9e44', backgroundColor: o.bg || '#2f9e44',
    fillStyle: 'solid',
    strokeWidth: o.strokeWidth !== undefined ? o.strokeWidth : 1,
    strokeStyle: 'solid',
    roughness: o.roughness !== undefined ? o.roughness : 0,
    opacity: o.opacity !== undefined ? o.opacity : 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: o.groupIds || [],
    boundElements: o.textId ? [{ id: o.textId, type: 'text' }] : null,
    link: null, locked: false,
  };
}

// ─── Pill（胶囊形状）= 超大圆角 rect ───
function pill(id, x, y, w, h, o = {}) {
  return rect(id, x, y, w, h, {
    ...o,
    roughness: o.roughness !== undefined ? o.roughness : 0,
    roundness: { type: 3 },  // Excalidraw type:3 = 自适应圆角，配合小高度自动变胶囊
  });
}

// ─── 曲线工具（从 mindmap.js 提取）───

// 三次贝塞尔曲线采样
function cubicBezier(t, p0, p1, p2, p3) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

// S 形曲线点集（Markmap 风格）
// 控制点：水平拉出 60% 距离形成 S 形
function sCurvePoints(x0, y0, x1, y1, steps) {
  const pts = [];
  const cx = (x1 - x0) * 0.6;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = cubicBezier(t, x0, x0 + cx, x1 - cx, x1);
    const py = cubicBezier(t, y0, y0, y1, y1);
    pts.push([px - x0, py - y0]);
  }
  return pts;
}

// ─── 多边形原子 ───

/**
 * hexagon — 六边形（闭合多边形）
 * 流程图中表示"准备/初始化"步骤
 *
 *      /----\
 *     /      \
 *     \      /
 *      \----/
 */
function hexagon(id, x, y, w, h, o = {}) {
  const ox = w * 0.22; // 左右尖端内缩量
  const pts = [
    [ox, 0],            // 左上
    [w - ox, 0],        // 右上
    [w, h / 2],         // 右中
    [w - ox, h],        // 右下
    [ox, h],            // 左下
    [0, h / 2],         // 左中
    [ox, 0],            // 闭合
  ];
  const el = line(id, x, y, pts, {
    stroke: o.stroke || '#1971c2',
    bg: o.bg || '#d0ebff',
    fillStyle: o.fillStyle || 'solid',
    strokeWidth: o.strokeWidth !== undefined ? o.strokeWidth : 2,
    roughness: o.roughness !== undefined ? o.roughness : _r(),
    opacity: o.opacity !== undefined ? o.opacity : 100,
    groupIds: o.groupIds,
  });
  el.width = w;
  el.height = h;
  return el;
}

/**
 * parallelogram — 平行四边形（闭合多边形）
 * 流程图中表示"输入/输出"
 *
 *       /----------/
 *      /          /
 *     /----------/
 */
function parallelogram(id, x, y, w, h, o = {}) {
  const skew = w * 0.18; // 倾斜量
  const pts = [
    [skew, 0],          // 左上
    [w, 0],             // 右上
    [w - skew, h],      // 右下
    [0, h],             // 左下
    [skew, 0],          // 闭合
  ];
  const el = line(id, x, y, pts, {
    stroke: o.stroke || '#e8590c',
    bg: o.bg || '#ffe8cc',
    fillStyle: o.fillStyle || 'solid',
    strokeWidth: o.strokeWidth !== undefined ? o.strokeWidth : 2,
    roughness: o.roughness !== undefined ? o.roughness : _r(),
    opacity: o.opacity !== undefined ? o.opacity : 100,
    groupIds: o.groupIds,
  });
  el.width = w;
  el.height = h;
  return el;
}

// ─── Binding 后处理 ───
// 扫描所有 arrow 的 startBinding/endBinding，将 arrow 注册到目标 shape 的 boundElements
function wireBindings(elements) {
  for (const el of elements) {
    if (el.type !== 'arrow') continue;
    const bindings = [el.startBinding, el.endBinding].filter(Boolean);
    for (const b of bindings) {
      const target = elements.find(e => e.id === b.elementId);
      if (!target) continue;
      if (!target.boundElements) target.boundElements = [];
      if (!target.boundElements.find(be => be.id === el.id && be.type === 'arrow')) {
        target.boundElements.push({ id: el.id, type: 'arrow' });
      }
    }
  }
}

// ─── 带文字的形状（统一原子）───

/**
 * labeledRect — 带文字的矩形，文字自动居中
 *
 * 推荐用法：新代码用 labeledRect 代替手动组装 rect + text。
 * 现有 generators 大多使用手动组装（历史原因），逐步迁移中。
 *
 * @param {string} id - 元素 ID
 * @param {number} cx - 中心 X
 * @param {number} cy - 中心 Y
 * @param {string} label - 文字内容
 * @param {object} [opts]
 * @param {string} [opts.color] - 颜色名（blue/green/...），不传则无框纯文字
 * @param {number} [opts.fontSize=14]
 * @param {number} [opts.w] - 固定宽度，不传则自适应文字
 * @param {number} [opts.h] - 固定高度
 * @param {number} [opts.padX=12] - 水平内边距
 * @param {number} [opts.padY=8] - 垂直内边距
 * @param {string} [opts.textColor] - 文字颜色覆盖
 * @param {string} [opts.fill] - 填充色覆盖（默认用 color 的 bg）
 * @param {object} [opts.shapeOpts] - 传给 rect() 的额外选项
 * @param {string} [opts.origin='center'] - 坐标原点：'center'=中心点(默认), 'topLeft'=左上角(需提供 w/h)
 * @returns {{ elements: any[], bounds: { x, y, w, h } }}
 */
function labeledRect(id, px, py, label, opts = {}) {
  const fs = opts.fontSize || 14;
  const padX = opts.padX !== undefined ? opts.padX : 12;
  const padY = opts.padY !== undefined ? opts.padY : 8;
  const tw = estimateTextWidth(label, fs);
  const w = opts.w || (tw + padX * 2);
  const h = opts.h || (fs * 1.25 + padY * 2);
  const x = opts.origin === 'topLeft' ? px : px - w / 2;
  const y = opts.origin === 'topLeft' ? py : py - h / 2;

  const textH = fs * 1.25;
  const textY = y + (h - textH) / 2;

  const c = opts.color ? getColor(opts.color) : null;
  const elements = [];

  if (c) {
    elements.push(rect(id, x, y, w, h, {
      stroke: c.stroke,
      bg: opts.fill || c.bg,
      ...(opts.shapeOpts || {}),
    }));
  }

  elements.push(text(`${id}_t`, x, textY, w, textH, label, {
    fontSize: fs,
    color: opts.textColor || (c ? (c.text || c.stroke) : themeColor('title')),
    textAlign: 'center',
  }));

  return { elements, bounds: { x, y, w, h } };
}

// ─── 文件包装 ───
function wrapExcalidraw(elements) {
  wireBindings(elements);
  normalizeBoundText(elements);
  return {
    type: 'excalidraw', version: 2, source: 'https://excalidraw.com',
    elements,
    appState: { viewBackgroundColor: themeColor('bg'), gridSize: null },
    files: {},
  };
}

// ─── 后处理：修正 containerId 文字的位置和高度 ───
// Excalidraw 对 ellipse/rectangle 容器内的文字有不同的居中算法
// 这里统一修正，确保渲染结果正确
const BOUND_TEXT_PADDING = 5;

function normalizeBoundText(elements) {
  const byId = new Map(elements.map(e => [e.id, e]));

  for (const el of elements) {
    if (el.type !== 'text' || !el.containerId) continue;
    const container = byId.get(el.containerId);
    if (!container) continue;

    // 修正 text height = fontSize * lineHeight
    const lineHeight = el.lineHeight || 1.25;
    const lines = (el.text || '').split('\n').length;
    el.height = Math.round(el.fontSize * lineHeight * lines);

    // 修正 text width = container 可用宽度（居中对齐时）
    if (container.type === 'ellipse') {
      const maxW = (container.width / 2) * Math.sqrt(2) - BOUND_TEXT_PADDING * 2;
      el.width = Math.min(el.width, maxW);
    }

    // 修正 y 坐标
    if (el.verticalAlign === 'middle') {
      if (container.type === 'ellipse') {
        // Excalidraw ellipse 居中：内接矩形内居中
        const offsetY = (container.height / 2) * (1 - Math.sqrt(2) / 2) + BOUND_TEXT_PADDING;
        const maxRectH = (container.height / 2) * Math.sqrt(2) - BOUND_TEXT_PADDING * 2;
        el.y = container.y + offsetY + (maxRectH - el.height) / 2;
      } else {
        // Rectangle 居中
        el.y = container.y + (container.height - el.height) / 2;
      }
    }

    // 修正 x 坐标（水平居中）
    if (el.textAlign === 'center') {
      if (container.type === 'ellipse') {
        const maxW = (container.width / 2) * Math.sqrt(2) - BOUND_TEXT_PADDING * 2;
        el.x = container.x + (container.width - maxW) / 2;
        el.width = maxW;
      } else {
        el.x = container.x + BOUND_TEXT_PADDING;
        el.width = container.width - BOUND_TEXT_PADDING * 2;
      }
    }
  }
}

module.exports = {
  seed, resetSeed, setStyle, getStyle, setTheme, getTheme, isDark, themeColor,
  setColorTheme, getColorTheme, listPalettes,
  COLORS, getColor, contrastText,
  text, rect, diamond, line, arrow, ellipse, pill,
  hexagon, parallelogram, labeledRect,
  estimateTextWidth, genGroupId,
  cubicBezier, sCurvePoints,
  wireBindings, wrapExcalidraw,
};
