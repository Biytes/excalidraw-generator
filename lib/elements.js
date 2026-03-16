/**
 * Excalidraw 元素工厂 — 所有生成器的共享层
 *
 * 提供：元素构造函数、颜色预设、seed 管理、文件包装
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

// 主题感知的中性色（坐标轴、标签、网格线等）
function themeColor(role) {
  const map = {
    light: {
      bg: '#ffffff',            // 画布背景
      title: '#1e1e1e',         // 标题
      subtitle: '#64748b',      // 副标题
      label: '#495057',         // 行标签、X轴标签
      muted: '#868e96',         // 次要文字（月份、日期、图例）
      axis: '#dee2e6',          // 坐标轴
      grid: '#f1f3f5',          // 网格线
      todayLine: '#fa5252',     // Today 线
      todayText: '#fa5252',     // Today 文字
      legendBg: '#f8f9fa',      // 图例背景
      legendBorder: '#868e96',  // 图例边框
      groupBgEven: '#f1f3f5',   // 组行背景（偶数）
      groupBgOdd: '#ffffff',    // 组行背景（奇数）
      colDot: '#495057',        // 列顶部圆点
    },
    dark: {
      bg: '#191919',
      title: '#f0f0f0',
      subtitle: '#a0b0c0',
      label: '#d0d8e0',
      muted: '#90a0b0',
      axis: '#3a3a3a',
      grid: '#2a2a2a',
      todayLine: '#ff6b6b',
      todayText: '#ff6b6b',
      legendBg: '#252525',
      legendBorder: '#4a4a4a',
      groupBgEven: '#222222',
      groupBgOdd: '#191919',
      colDot: '#90a0b0',
    },
  };
  return map[_theme][role] || map.light[role];
}

// ─── Seed 管理 ───
let _seed = 10000;
const seed = () => _seed++;
const resetSeed = () => { _seed = 10000; _style = 'sketch'; _theme = 'light'; };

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
  const palette = isDark() ? COLORS_DARK : COLORS_LIGHT;
  return palette[name] || palette.gray;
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
    roughness: 0, opacity: o.opacity || 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: [], boundElements: null,
    link: null, locked: false,
    containerId: o.containerId || null, lineHeight: 1.25,
  };
}

function rect(id, x, y, w, h, o = {}) {
  return {
    type: 'rectangle', id, x, y, width: w, height: h,
    strokeColor: o.stroke || '#adb5bd', backgroundColor: o.bg || '#ced4da',
    fillStyle: o.fillStyle || 'solid', strokeWidth: o.strokeWidth || 2,
    strokeStyle: o.strokeStyle || 'solid',
    roughness: o.roughness !== undefined ? o.roughness : _r(),
    opacity: o.opacity || 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: [],
    boundElements: o.textId ? [{ id: o.textId, type: 'text' }] : null,
    link: null, locked: false, roundness: _rn(),
  };
}

function diamond(id, x, y, w, h, o = {}) {
  return {
    type: 'diamond', id, x, y, width: w, height: h,
    strokeColor: o.stroke || '#e8590c', backgroundColor: o.bg || '#ffe8cc',
    fillStyle: 'solid', strokeWidth: o.strokeWidth || 2, strokeStyle: 'solid',
    roughness: _r(), opacity: o.opacity || 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: [],
    boundElements: o.textId ? [{ id: o.textId, type: 'text' }] : null,
    link: null, locked: false, roundness: null,
  };
}

function line(id, x, y, pts, o = {}) {
  return {
    type: 'line', id, x, y,
    width: Math.abs((pts[1]?.[0] || 0) - (pts[0]?.[0] || 0)),
    height: Math.abs((pts[1]?.[1] || 0) - (pts[0]?.[1] || 0)),
    strokeColor: o.stroke || '#dee2e6', backgroundColor: 'transparent',
    fillStyle: 'solid', strokeWidth: o.strokeWidth || 2,
    strokeStyle: o.strokeStyle || 'solid',
    roughness: o.roughness !== undefined ? o.roughness : _r(),
    opacity: o.opacity || 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: [], boundElements: null,
    link: null, locked: false, points: pts,
  };
}

function arrow(id, x, y, pts, o = {}) {
  return {
    type: 'arrow', id, x, y,
    width: Math.abs((pts[1]?.[0] || 0) - (pts[0]?.[0] || 0)),
    height: Math.abs((pts[1]?.[1] || 0) - (pts[0]?.[1] || 0)),
    strokeColor: o.stroke || '#1e1e1e', backgroundColor: 'transparent',
    fillStyle: 'solid', strokeWidth: o.strokeWidth || 2, strokeStyle: 'solid',
    roughness: _r(), opacity: o.opacity || 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: [], boundElements: null,
    link: null, locked: false, points: pts,
    startBinding: null, endBinding: null,
    startArrowhead: null, endArrowhead: o.endArrowhead || 'arrow',
    lastCommittedPoint: null,
  };
}

function ellipse(id, x, y, w, h, o = {}) {
  return {
    type: 'ellipse', id, x, y, width: w, height: h,
    strokeColor: o.stroke || '#2f9e44', backgroundColor: o.bg || '#2f9e44',
    fillStyle: 'solid', strokeWidth: 1, strokeStyle: 'solid',
    roughness: 0, opacity: 100, angle: 0,
    seed: seed(), version: 1, versionNonce: seed(),
    isDeleted: false, groupIds: [], boundElements: null,
    link: null, locked: false,
  };
}

// ─── 文件包装 ───
function wrapExcalidraw(elements) {
  return {
    type: 'excalidraw', version: 2, source: 'https://excalidraw.com',
    elements,
    appState: { viewBackgroundColor: themeColor('bg'), gridSize: null },
    files: {},
  };
}

module.exports = {
  seed, resetSeed, setStyle, getStyle, setTheme, getTheme, isDark, themeColor,
  COLORS, getColor,
  text, rect, diamond, line, arrow, ellipse,
  wrapExcalidraw,
};
