#!/usr/bin/env node
/**
 * 手工复刻参考图 v4 — 拉大尺寸 + 精确对齐
 */
const fs = require('fs');
const path = require('path');
const { resetSeed, setStyle, text, rect, line, ellipse, wrapExcalidraw } = require('../lib/elements');

resetSeed();
setStyle('sketch');
const els = [];

// ─── 时间轴 ───
const LABEL_W = 220;
const LEFT = LABEL_W + 15;
const RIGHT = 2100;
const DAY0 = new Date('2025-11-01').getTime();
const TOTAL_DAYS = 162;
const PX = (RIGHT - LEFT) / TOTAL_DAYS;
const xOf = (d) => LEFT + ((new Date(d).getTime() - DAY0) / 864e5) * PX;

// 颜色
const C = {
  blue:   { stroke: '#4a90d9', bg: '#dae8f7', bgLight: '#edf4fc', text: '#2c5aa0' },
  orange: { stroke: '#e8873a', bg: '#fde4c8', bgLight: '#fef5ec', text: '#b35f1a' },
  green:  { stroke: '#5cb85c', bg: '#d4edda', bgLight: '#edf8ee', text: '#2d7a2d' },
  purple: { stroke: '#8b5cf6', bg: '#e8d8ff', bgLight: '#f5f0ff', text: '#6b3fc7' },
  red:    { stroke: '#e04040', bg: '#fdd',    bgLight: '#fee',    text: '#b02020' },
  yellow: { stroke: '#d4a017', bg: '#fff3bf', bgLight: '#fffae6', text: '#8a6a10' },
  gray:   { stroke: '#aaa',   bg: '#eee',    bgLight: '#f8f8f8', text: '#666' },
};

// ─── 固定尺寸（加大）───
const MAIN_H = 48;
const SUB_H = 28;
const MAIN_ROW = 72;
const SUB_ROW = 40;
const PHASE_H = 60;
const SEP_GAP = 20;

// ─── 计算 Y 坐标 ───
let curY = 12;
const phaseY = curY;
curY += PHASE_H + 16;

const colDotY = curY;
const colLabelY = curY + 14;
const colDescY = curY + 50;
curY += 80;

const axisY = curY;
curY += SEP_GAP;

// Group 1
const g1 = { top: curY };
g1.mainY = curY;
curY += MAIN_ROW;
g1.sub1Y = curY;
curY += SUB_ROW;
g1.sub2Y = curY;
curY += SUB_ROW;
g1.bottom = curY;
g1.sep = curY + SEP_GAP / 2;
curY += SEP_GAP;

// Group 2
const g2 = { top: curY };
g2.mainY = curY;
curY += MAIN_ROW;
g2.sub1Y = curY;
curY += SUB_ROW;
g2.sub2Y = curY;
curY += SUB_ROW;
g2.sub3Y = curY;
curY += SUB_ROW;
g2.bottom = curY;
g2.sep = curY + SEP_GAP / 2;
curY += SEP_GAP;

// Group 3
const g3 = { top: curY };
g3.mainY = curY;
curY += MAIN_ROW;
g3.bottom = curY;
g3.sep = curY + SEP_GAP / 2;
curY += SEP_GAP;

// Group 4
const g4 = { top: curY };
g4.mainY = curY;
curY += MAIN_ROW;
g4.bottom = curY;
g4.sep = curY + SEP_GAP / 2;
curY += SEP_GAP;

// Group 5
const g5 = { top: curY };
g5.mainY = curY;
curY += MAIN_ROW;
g5.bottom = curY;

const bottomY = curY;

// ═══════════════════════════════════════
// 渲染
// ═══════════════════════════════════════

// ─── Phase backgrounds ───
const bgH = bottomY - axisY;
els.push(rect('phasebg_b', xOf('2025-11-01'), axisY, xOf('2026-01-31') - xOf('2025-11-01'), bgH, {
  stroke: 'transparent', bg: C.blue.bgLight, strokeWidth: 0, opacity: 50, roughness: 0,
}));
els.push(rect('phasebg_o', xOf('2026-01-04'), axisY, xOf('2026-02-28') - xOf('2026-01-04'), bgH, {
  stroke: 'transparent', bg: C.orange.bgLight, strokeWidth: 0, opacity: 50, roughness: 0,
}));
els.push(rect('phasebg_g', xOf('2026-02-28'), axisY, xOf('2026-04-10') - xOf('2026-02-28'), bgH, {
  stroke: 'transparent', bg: C.green.bgLight, strokeWidth: 0, opacity: 50, roughness: 0,
}));

// Group backgrounds
els.push(rect('g1bg', LEFT - 5, g1.top - 2, RIGHT - LEFT + 10, g1.bottom - g1.top + 4, {
  stroke: 'transparent', bg: '#dfe6f0', strokeWidth: 0, opacity: 40, roughness: 0,
}));
els.push(rect('g2bg', LEFT - 5, g2.top - 2, RIGHT - LEFT + 10, g2.bottom - g2.top + 4, {
  stroke: 'transparent', bg: '#dfe6f0', strokeWidth: 0, opacity: 25, roughness: 0,
}));

// ─── Phase top bars ───
function phaseBar(id, start, end, color, label) {
  const x1 = xOf(start), w = xOf(end) - x1;
  const tid = `${id}_t`;
  els.push(rect(id, x1, phaseY, w, PHASE_H, {
    stroke: color.stroke, bg: color.bg, strokeStyle: 'dashed', strokeWidth: 2,
    opacity: 75, textId: tid,
  }));
  els.push(text(tid, x1, phaseY + PHASE_H / 2 - 10, w, 20, label, {
    fontSize: 18, fontFamily: 1, color: color.text,
    containerId: id, textAlign: 'center', verticalAlign: 'middle',
  }));
}
phaseBar('ph_b', '2025-11-01', '2026-01-31', C.blue, '技术开发');
phaseBar('ph_o', '2026-01-04', '2026-02-28', C.orange, 'QA测试');
phaseBar('ph_g', '2026-02-28', '2026-04-10', C.green, '内部体验');

// ─── Columns ───
const cols = [
  { date: '2025-11-01', label: '202511', desc: '产品设计、方案搭建' },
  { date: '2025-12-01', label: '202512', desc: '功能开发实现' },
  { date: '2026-01-01', label: '202601', desc: '全场景测试覆盖' },
  { date: '2026-02-01', label: '202602', desc: '全场景测试覆盖' },
  { date: '2026-03-01', label: '202603', desc: 'UAT测试验证、内部体验' },
  { date: '2026-04-01', label: '202604', desc: '' },
];
cols.forEach((col, i) => {
  const x = xOf(col.date);
  // 圆点
  els.push(ellipse(`cd${i}`, x - 5, colDotY - 5, 10, 10, { stroke: '#333', bg: '#333' }));
  // 月份标签：精确居中（等宽字体，每个字符约 9.6px）
  const charW = 9.6;
  const labelW = col.label.length * charW;
  els.push(text(`cl${i}`, x - labelW / 2, colLabelY, labelW, 22, col.label, {
    fontSize: 16, fontFamily: 3, color: '#333', textAlign: 'center',
  }));
  // 描述
  if (col.desc) {
    const dw = col.desc.length * 6.5 + 8;
    els.push(text(`cd2${i}`, x - dw / 2, colDescY, dw, 14, col.desc, {
      fontSize: 10, fontFamily: 3, color: '#999', textAlign: 'center',
    }));
  }
  // 垂直虚线：从圆点到底部
  els.push(line(`vl${i}`, x, colDotY, [[0, 0], [0, bottomY - colDotY]], {
    stroke: '#d0d0d0', strokeWidth: 1, strokeStyle: 'dashed', roughness: 0,
  }));
});

// ─── Axis + Separators ───
const lineX0 = xOf('2025-11-01');
const lineX1 = xOf('2026-04-01');
const lineW = lineX1 - lineX0;
els.push(line('axis', lineX0, axisY, [[0, 0], [lineW, 0]], { stroke: '#999', strokeWidth: 2, roughness: 0 }));
[g1.sep, g2.sep, g3.sep, g4.sep].forEach((y, i) => {
  els.push(line(`sep${i}`, lineX0, y, [[0, 0], [lineW, 0]], { stroke: '#bbb', strokeWidth: 2, roughness: 0 }));
});

// ─── Helpers ───
function mainBar(id, start, end, color, label, y) {
  const x1 = xOf(start), w = Math.max(xOf(end) - x1, 50);
  const tid = `${id}_t`;
  els.push(rect(id, x1, y, w, MAIN_H, {
    stroke: color.stroke, bg: color.bg, strokeWidth: 2, textId: tid,
  }));
  els.push(text(tid, x1, y + MAIN_H / 2 - 8, w, 16, label, {
    fontSize: 13, fontFamily: 3, color: color.text,
    containerId: id, textAlign: 'center', verticalAlign: 'middle',
  }));
}

function subBar(id, start, end, color, label, y) {
  const x1 = xOf(start), w = Math.max(xOf(end) - x1, 40);
  const tid = `${id}_t`;
  els.push(rect(id, x1, y, w, SUB_H, {
    stroke: color.bg, bg: color.bgLight, strokeWidth: 1, opacity: 75, textId: tid,
  }));
  els.push(text(tid, x1, y + SUB_H / 2 - 6, w, 12, label, {
    fontSize: 10, fontFamily: 3, color: color.text,
    containerId: id, textAlign: 'center', verticalAlign: 'middle',
  }));
}

// 左侧标签：barMidY = 对齐目标的垂直中心
function leftLabel(id, barMidY, lines, fontSize) {
  const lineH = fontSize * 1.25;
  const totalH = lines.length * lineH;
  const startY = barMidY - totalH / 2;
  els.push(text(id, 5, startY, LABEL_W, totalH, lines.join('\n'), {
    fontSize, fontFamily: 3, color: '#555', textAlign: 'right',
  }));
}

// ─── Group 1 ───
leftLabel('g1a', g1.mainY + MAIN_H / 2, ['排期与最长路径', '(11.29-1.09)', '(1.06-1.31)'], 12);
leftLabel('g1c', g1.sub2Y + SUB_H / 2, ['模块排期最长路径'], 12);

mainBar('g1m1', '2025-11-15', '2025-11-30', C.purple, '产品UI设计定稿 11.31', g1.mainY);
mainBar('g1m2', '2025-11-29', '2026-01-09', C.blue,   '技术开发 11.29-1.09',   g1.mainY);
mainBar('g1m3', '2026-01-04', '2026-01-31', C.orange,  'QA测试 1.04-1.31',      g1.mainY);
mainBar('g1m4', '2026-01-31', '2026-02-20', C.gray,    'UI 设计验收',            g1.mainY);

subBar('g1s1', '2025-11-29', '2026-01-09', C.blue,   '前端: 支付 11.29-1.09',   g1.sub1Y);
subBar('g1s2', '2025-12-12', '2025-12-31', C.orange,  '后端: 账户 12.12-12.31',  g1.sub2Y);
subBar('g1s3', '2026-01-02', '2026-01-30', C.orange,  '支付 1.02-1.30',          g1.sub2Y);

// ─── Group 2 ───
leftLabel('g2a', g2.mainY + MAIN_H / 2, ['(11.29-2.09)', '(1.04-2.27)', '(2.28-3.13)'], 12);
leftLabel('g2c', g2.sub3Y + SUB_H / 2, ['模块排期最长路径'], 12);

mainBar('g2m1', '2025-11-15', '2025-11-30', C.purple, '产品UI设计定稿 11.31',  g2.mainY);
mainBar('g2m2', '2025-12-01', '2026-02-03', C.blue,   '技术开发 12.01-2.03',    g2.mainY);
mainBar('g2m3', '2026-02-06', '2026-02-27', C.orange,  'QA测试 2.06-2.27',      g2.mainY);

subBar('g2s1', '2025-12-01', '2025-12-31', C.blue,   '其他产品功能 12.01-12.31', g2.sub1Y);
subBar('g2s2', '2026-01-04', '2026-01-31', C.orange,  '其他功能测试 1.04-1.31',  g2.sub1Y);

subBar('g2s3', '2025-12-20', '2026-01-08', C.yellow,  '资产产品设计定稿 1.08',   g2.sub2Y);
subBar('g2s4', '2026-01-08', '2026-01-31', C.blue,    '资产开发 1.08-1.31',      g2.sub2Y);
subBar('g2s5', '2026-02-02', '2026-02-12', C.orange,  '资产测试 2.02-2.12',      g2.sub2Y);

subBar('g2s6', '2025-12-25', '2026-01-08', C.yellow,  '金融产品设计定稿 1.08',   g2.sub3Y);
subBar('g2s7', '2026-02-02', '2026-02-09', C.blue,    '金融开发 2.02-2.09',      g2.sub3Y);
subBar('g2s8', '2026-02-06', '2026-02-27', C.orange,  '金融测试 2.06-2.27',      g2.sub3Y);

// ─── Group 3 ───
leftLabel('g3a', g3.mainY + MAIN_H / 2, ['K线开发 (11.24-11.29)', 'K线测试 (1.04-1.30)'], 12);

mainBar('g3m1', '2025-11-24', '2025-12-29', C.blue,  '前端K线组件 11.24-12.29', g3.mainY);
mainBar('g3m2', '2026-01-04', '2026-01-30', C.orange, '组件测试 1.04-1.30',      g3.mainY);

// ─── Group 4 ───
leftLabel('g4a', g4.mainY + MAIN_H / 2, ['慢接口治理持续进行'], 12);

mainBar('g4m1', '2025-12-01', '2026-02-15', C.red, '后端慢接口治理 持续进行中', g4.mainY);

// ─── Group 5 ───
leftLabel('g5a', g5.mainY + MAIN_H / 2, ['UAT & 上线'], 12);

mainBar('g5m1', '2026-03-06', '2026-03-09', C.green, 'UAT\n3.06-3.09',            g5.mainY);
mainBar('g5m2', '2026-03-10', '2026-03-30', C.green, '销售与客服体验 3.10-3.30',   g5.mainY);

// ─── Output ───
const outputDir = path.join(__dirname, '..', 'output', 'excalidraw');
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(
  path.join(outputDir, 'replica-gantt.excalidraw'),
  JSON.stringify(wrapExcalidraw(els), null, 2)
);
console.log(`replica-gantt v4: ${els.length} elements`);
