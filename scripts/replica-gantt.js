#!/usr/bin/env node
/**
 * 手工复刻参考图 v7
 * - Phase 条按列宽定位，不重叠，有间隙
 * - 月份标签在虚线右侧
 * - 同行 bar 之间 3px 间隙
 * - z-order: 背景 → 竖线 → phase条 → 横线 → 圆点标签 → bar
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

// 列位置（用于 phase 定位）
const colX = {
  '202511': xOf('2025-11-01'),
  '202512': xOf('2025-12-01'),
  '202601': xOf('2026-01-01'),
  '202602': xOf('2026-02-01'),
  '202603': xOf('2026-03-01'),
  '202604': xOf('2026-04-01'),
};

// 颜色
const C = {
  blue:   { stroke: '#2b7cd9', bg: '#c4ddf5', bgLight: '#e8f2fc', text: '#1a5fa0' },
  orange: { stroke: '#d97020', bg: '#fdd8b0', bgLight: '#fef0e0', text: '#a04a10' },
  green:  { stroke: '#3da03d', bg: '#b8e6c0', bgLight: '#e0f5e4', text: '#1d6a1d' },
  purple: { stroke: '#7c3aed', bg: '#dcc8ff', bgLight: '#f0e8ff', text: '#5b2daa' },
  red:    { stroke: '#d03030', bg: '#fcc', bgLight: '#fee8e8', text: '#a01818' },
  yellow: { stroke: '#c49010', bg: '#ffecaa', bgLight: '#fff8dd', text: '#7a5a08' },
  gray:   { stroke: '#999', bg: '#e0e0e0', bgLight: '#f2f2f2', text: '#555' },
};

// ─── 固定尺寸 ───
const MAIN_H = 48;
const SUB_H = 28;
const MAIN_ROW = 82;      // 72→82 主任务行间距加大
const SUB_ROW = 46;        // 40→46 子任务行间距加大
const PHASE_H = 52;
const PHASE_GAP = 8;
const BAR_GAP = 3;             // 同行 bar 之间间隙
const BAR_PAD = 6;             // bar 距虚线（月首/月末）的 padding
const SEP_GAP = 20;

// ─── 计算 Y 坐标 ───
let curY = 12;
const phaseY = curY;
curY += PHASE_H + 18;        // phase条底部到圆点的距离加大

const colDotY = curY;
const colLabelY = curY + 14;
const colDescY = curY + 40;
curY += 64;

const axisY = curY;
curY += SEP_GAP;

// Group 1（主任务拆 2 行，因有时间重叠）
const g1 = { top: curY };
g1.mainAY = curY;    // 行A: 产品UI设计定稿 + QA测试
curY += MAIN_ROW;
g1.mainBY = curY;    // 行B: 技术开发 + UI设计验收
curY += MAIN_ROW;
g1.sub1Y = curY;
curY += SUB_ROW;
g1.sub2Y = curY;
curY += SUB_ROW;
g1.bottom = curY;
g1.sep = curY + SEP_GAP / 2;
curY += SEP_GAP;

// Group 2（主任务拆 2 行 + subtask 4 行）
const g2 = { top: curY };
g2.mainAY = curY;    // 行A: 产品UI设计定稿 + QA测试
curY += MAIN_ROW;
g2.mainBY = curY;    // 行B: 技术开发
curY += MAIN_ROW;
g2.sub1Y = curY;    // 其他产品功能 / 其他功能测试
curY += SUB_ROW;
g2.sub2Y = curY;    // 资产设计定稿 / 资产开发 / 资产测试
curY += SUB_ROW;
g2.sub3Y = curY;    // 金融设计定稿 / 金融开发
curY += SUB_ROW;
g2.sub4Y = curY;    // 金融测试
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
// 渲染 z-order: 背景 → 竖线 → phase条 → 横线 → 圆点标签 → bar
// ═══════════════════════════════════════

// ─── 1. Phase backgrounds（最淡色带）───
const bgTop = colDotY - 5;
const bgH = bottomY - bgTop + 10;
els.push(rect('phasebg_b', colX['202511'], bgTop, colX['202601'] - colX['202511'], bgH, {
  stroke: 'transparent', bg: C.blue.bgLight, strokeWidth: 0, opacity: 40, roughness: 0,
}));
els.push(rect('phasebg_o', colX['202601'], bgTop, colX['202603'] - colX['202601'], bgH, {
  stroke: 'transparent', bg: C.orange.bgLight, strokeWidth: 0, opacity: 40, roughness: 0,
}));
els.push(rect('phasebg_g', colX['202603'], bgTop, RIGHT - colX['202603'] + 30, bgH, {
  stroke: 'transparent', bg: C.green.bgLight, strokeWidth: 0, opacity: 40, roughness: 0,
}));

// Group backgrounds
els.push(rect('g1bg', LEFT - 5, g1.top - 2, RIGHT - LEFT + 10, g1.bottom - g1.top + 4, {
  stroke: 'transparent', bg: '#e8edf4', strokeWidth: 0, opacity: 30, roughness: 0,
}));
els.push(rect('g2bg', LEFT - 5, g2.top - 2, RIGHT - LEFT + 10, g2.bottom - g2.top + 4, {
  stroke: 'transparent', bg: '#e8edf4', strokeWidth: 0, opacity: 18, roughness: 0,
}));

// ─── 2. 竖虚线（从顶部贯穿到底部）───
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
  // 竖虚线从圆点下方开始（不穿过 phase 条区域）
  const vlTop = colDotY + 10;  // 圆点下方
  els.push(line(`vl${i}`, x, vlTop, [[0, 0], [0, bottomY - vlTop + 20]], {
    stroke: '#c0c0c0', strokeWidth: 1, strokeStyle: 'dashed', roughness: 0,
  }));
});

// 周网格线：每月 3 条（4 等分）
{
  let weekIdx = 0;
  for (let ci = 0; ci < cols.length - 1; ci++) {
    const x0 = xOf(cols[ci].date);
    const x1 = xOf(cols[ci + 1].date);
    const span = x1 - x0;
    for (let j = 1; j <= 3; j++) {
      const x = x0 + (span * j) / 4;
      els.push(line(`wl${weekIdx}`, x, axisY, [[0, 0], [0, bottomY - axisY]], {
        stroke: '#ddd', strokeWidth: 1, strokeStyle: 'dashed', roughness: 0, opacity: 60,
      }));
      weekIdx++;
    }
  }
}

// ─── 3. Phase top bars（在竖线上面，按列宽定位）───
function phaseBar(id, x1, x2, color, label) {
  const w = x2 - x1;
  const tid = `${id}_t`;
  els.push(rect(id, x1, phaseY, w, PHASE_H, {
    stroke: color.stroke, bg: color.bg, strokeStyle: 'dashed', strokeWidth: 2, opacity: 85, textId: tid,
  }));
  els.push(text(tid, x1, phaseY + PHASE_H / 2 - 10, w, 20, label, {
    fontSize: 22, fontFamily: 1, color: color.text,
    containerId: id, textAlign: 'center', verticalAlign: 'middle',
  }));
}
// 按列边界定位，留间隙
const G = PHASE_GAP / 2;
phaseBar('ph_b', colX['202511'] + G, colX['202601'] - G, C.blue, '技术开发');
phaseBar('ph_o', colX['202601'] + G, colX['202603'] - G, C.orange, 'QA测试');
phaseBar('ph_g', colX['202603'] + G, colX['202604'] + 80, C.green, '内部体验');

// ─── 4. Axis + Separators（延伸到左侧标签区）───
const lineX0 = 5;             // 从最左边开始
const lineW = RIGHT - lineX0 + 30;
els.push(line('axis', lineX0, axisY, [[0, 0], [lineW, 0]], { stroke: '#999', strokeWidth: 2, roughness: 0 }));
[g1.sep, g2.sep, g3.sep, g4.sep].forEach((y, i) => {
  els.push(line(`sep${i}`, lineX0, y, [[0, 0], [lineW, 0]], { stroke: '#ccc', strokeWidth: 1, strokeStyle: 'dashed', roughness: 0 }));
});

// ─── 5. 圆点 + 月份标签（在虚线右侧）───
cols.forEach((col, i) => {
  const x = xOf(col.date);
  els.push(ellipse(`cd${i}`, x - 5, colDotY - 5, 10, 10, { stroke: '#555', bg: '#555' }));
  // 月份标签：在虚线右侧（x + 8）
  const labelW = 80;
  els.push(text(`cl${i}`, x + 8, colLabelY, labelW, 28, col.label, {
    fontSize: 22, fontFamily: 3, color: '#333', textAlign: 'left',
  }));
  if (col.desc) {
    const dw = col.desc.length * 7 + 10;
    els.push(text(`cd2${i}`, x + 8, colDescY, dw, 16, col.desc, {
      fontSize: 11, fontFamily: 3, color: '#999', textAlign: 'left',
    }));
  }
});

// ─── 6. Helpers ───
// mainBar: name 在 bar 内，startTime/endTime 在 bar 左下/右下
function mainBar(id, start, end, color, name, startTime, endTime, y) {
  const rawX1 = xOf(start), rawW = xOf(end) - rawX1;
  const x1 = rawX1 + BAR_PAD, w = Math.max(rawW - BAR_PAD * 2, 50);
  const x2 = x1 + w;  // bar 右边缘
  const tid = `${id}_t`;
  els.push(rect(id, x1, y, w, MAIN_H, {
    stroke: color.stroke, bg: color.bg, strokeWidth: 2, textId: tid,
  }));
  els.push(text(tid, x1, y + MAIN_H / 2 - 8, w, 16, name, {
    fontSize: 14, fontFamily: 3, color: color.text,
    containerId: id, textAlign: 'center', verticalAlign: 'middle',
  }));
  // 时间标注：对齐 bar 的左/右边缘
  const timeY = y + MAIN_H + 2;
  if (startTime) {
    const tw = startTime.length * 7 + 4;
    els.push(text(`${id}_ts`, x1, timeY, tw, 14, startTime, {
      fontSize: 10, fontFamily: 3, color: '#999', textAlign: 'left',
    }));
  }
  if (endTime) {
    const tw = endTime.length * 7 + 4;
    els.push(text(`${id}_te`, x2 - tw, timeY, tw, 14, endTime, {
      fontSize: 10, fontFamily: 3, color: '#999', textAlign: 'right',
    }));
  }
}

// subBar: name 在 bar 内，时间精确定位到日期 x 坐标
function subBar(id, start, end, color, name, startTime, endTime, y) {
  const rawX1 = xOf(start), rawW = xOf(end) - rawX1;
  const x1 = rawX1 + BAR_PAD, w = Math.max(rawW - BAR_PAD * 2, 40);
  const x2 = x1 + w;  // bar 右边缘
  const tid = `${id}_t`;
  els.push(rect(id, x1, y, w, SUB_H, {
    stroke: color.bg, bg: color.bgLight, strokeWidth: 1, opacity: 75, textId: tid,
  }));
  els.push(text(tid, x1, y + SUB_H / 2 - 6, w, 12, name, {
    fontSize: 10, fontFamily: 3, color: color.text,
    containerId: id, textAlign: 'center', verticalAlign: 'middle',
  }));
  const timeY = y + SUB_H + 1;
  if (startTime) {
    const tw = startTime.length * 6 + 4;
    els.push(text(`${id}_ts`, x1, timeY, tw, 12, startTime, {
      fontSize: 9, fontFamily: 3, color: '#aaa', textAlign: 'left',
    }));
  }
  if (endTime) {
    const tw = endTime.length * 6 + 4;
    els.push(text(`${id}_te`, x2 - tw, timeY, tw, 12, endTime, {
      fontSize: 9, fontFamily: 3, color: '#aaa', textAlign: 'right',
    }));
  }
}

function leftLabel(id, barMidY, lines, fontSize) {
  const lineH = fontSize * 1.25;
  const totalH = lines.length * lineH;
  const startY = barMidY - totalH / 2;
  els.push(text(id, 5, startY, LABEL_W, totalH, lines.join('\n'), {
    fontSize, fontFamily: 3, color: '#555', textAlign: 'right',
  }));
}

// ─── Group 1 ───
// 主任务时间有重叠，拆成 A/B 两行
leftLabel('g1a', (g1.mainAY + g1.mainBY + MAIN_H) / 2, ['开发 (11.29-1.09)', '测试 (1.06-1.31)'], 12);
leftLabel('g1c', g1.sub2Y + SUB_H / 2, ['模块排期最长路径'], 12);

// 行A: 产品UI设计定稿 + QA测试（不重叠）
mainBar('g1m1', '2025-11-01', '2025-11-30', C.purple, '产品UI设计定稿', null, '11.30', g1.mainAY);
mainBar('g1m3', '2026-01-04', '2026-01-31', C.orange,  'QA测试', '1.04', '1.31',      g1.mainAY);
// 行B: 技术开发 + UI设计验收（不重叠）
mainBar('g1m2', '2025-11-29', '2026-01-09', C.blue,   '技术开发', '11.29', '1.09',   g1.mainBY);
mainBar('g1m4', '2026-01-31', '2026-02-15', C.gray,    'UI 设计验收', null, null,      g1.mainBY);  // startTime=null: 和 QA测试 1.31 共享边界

subBar('g1s1', '2025-11-29', '2026-01-09', C.blue,   '前端: 支付', '11.29', '1.09',   g1.sub1Y);
subBar('g1s2', '2025-12-12', '2025-12-31', C.orange,  '后端: 账户', '12.12', '12.31',  g1.sub2Y);
subBar('g1s3', '2026-01-02', '2026-01-30', C.orange,  '支付', '1.02', '1.30',          g1.sub2Y);

// ─── Group 2 ───
leftLabel('g2a', (g2.mainAY + g2.mainBY + MAIN_H) / 2, ['开发 (11.29-2.09)', '测试 (1.04-2.27)', 'UAT (2.28-3.13)'], 12);
leftLabel('g2c', g2.sub3Y + SUB_H / 2, ['模块排期最长路径'], 12);

// 行A: 产品UI设计定稿 + QA测试（不重叠）
mainBar('g2m1', '2025-11-01', '2025-11-30', C.purple, '产品UI设计定稿', null, '11.30',  g2.mainAY);
mainBar('g2m3', '2026-02-06', '2026-02-27', C.orange,  'QA测试', '2.06', '2.27',      g2.mainAY);
// 行B: 技术开发（长条，和上面两个都有重叠）
mainBar('g2m2', '2025-12-01', '2026-02-03', C.blue,   '技术开发', '12.01', '2.03',    g2.mainBY);

subBar('g2s1', '2025-12-01', '2025-12-31', C.blue,   '其他产品功能', '12.01', '12.31', g2.sub1Y);
subBar('g2s2', '2026-01-04', '2026-01-31', C.orange,  '其他功能测试', '1.04', '1.31',  g2.sub1Y);

subBar('g2s3', '2025-12-20', '2026-01-08', C.yellow,  '资产产品设计定稿', null, '1.08',   g2.sub2Y);
subBar('g2s4', '2026-01-08', '2026-01-31', C.blue,    '资产开发', null, '1.31',      g2.sub2Y);
subBar('g2s5', '2026-02-02', '2026-02-12', C.orange,  '资产测试', '2.02', '2.12',      g2.sub2Y);

subBar('g2s6', '2025-12-25', '2026-01-08', C.yellow,  '金融产品设计定稿', null, '1.08',   g2.sub3Y);
subBar('g2s7', '2026-02-02', '2026-02-09', C.blue,    '金融开发', '2.02', null,      g2.sub3Y);
subBar('g2s8', '2026-02-06', '2026-02-27', C.orange,  '金融测试', '2.06', '2.27',      g2.sub4Y);

// ─── Group 3 ───
leftLabel('g3a', g3.mainY + MAIN_H / 2, ['K线开发 (11.24-11.29)', 'K线测试 (1.04-1.30)'], 12);

mainBar('g3m1', '2025-11-24', '2025-12-29', C.blue,  '前端K线组件', '11.24', '12.29', g3.mainY);
mainBar('g3m2', '2026-01-04', '2026-01-30', C.orange, '组件测试', '1.04', '1.30',      g3.mainY);

// ─── Group 4 ───
leftLabel('g4a', g4.mainY + MAIN_H / 2, ['慢接口治理持续进行'], 12);

mainBar('g4m1', '2025-11-01', '2026-02-28', C.red, '后端慢接口治理', '11.01', '持续进行中', g4.mainY);

// ─── Group 5 ───
leftLabel('g5a', g5.mainY + MAIN_H / 2, ['UAT & 上线'], 12);

mainBar('g5m1', '2026-03-06', '2026-03-09', C.green, 'UAT', '3.06', '3.09',           g5.mainY);
mainBar('g5m2', '2026-03-10', '2026-03-30', C.green, '销售与客服体验', null, '3.30',     g5.mainY);  // startTime=null: 和 UAT 3.09 共享边界，不重复写

// ─── Legend ───
{
  const legendY = bottomY + 20;
  const legendItems = [
    { label: '开发', color: C.blue },
    { label: '测试', color: C.orange },
    { label: '设计', color: C.purple },
    { label: 'UAT', color: C.green },
    { label: '慢接口', color: C.red },
  ];
  let lx = LEFT;
  legendItems.forEach((item, i) => {
    els.push(rect(`leg_r${i}`, lx, legendY, 20, 14, {
      stroke: item.color.stroke, bg: item.color.bg, strokeWidth: 1, roughness: 0,
    }));
    const tw = item.label.length * 12 + 4;
    els.push(text(`leg_t${i}`, lx + 26, legendY - 1, tw, 16, item.label, {
      fontSize: 12, fontFamily: 3, color: '#555', textAlign: 'left',
    }));
    lx += 26 + tw + 20;
  });
}

// ─── Output ───
const outputDir = path.join(__dirname, '..', 'output', 'excalidraw');
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(
  path.join(outputDir, 'replica-gantt.excalidraw'),
  JSON.stringify(wrapExcalidraw(els), null, 2)
);
console.log(`replica-gantt v7: ${els.length} elements`);
