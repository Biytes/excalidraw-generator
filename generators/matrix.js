#!/usr/bin/env node
/**
 * Excalidraw 2×2 象限图生成器
 *
 * 四格背景色 + 标题分布四角 + 内容列表
 *
 * 布局模板:
 *
 *                         Title
 *
 *   ┌─────────────────────┐ ┌─────────────────────┐
 *   │ ◆ Q1 Title          │ │          Q2 Title ◆ │
 *   │ ─────               │ │               ───── │
 *   │ • item 1            │ │ • item 1            │
 *   │ • item 2            │ │ • item 2            │
 *   │      (light green)  │ │      (light red)    │
 *   └─────────────────────┘ └─────────────────────┘
 *   ┌─────────────────────┐ ┌─────────────────────┐
 *   │ ◆ Q3 Title          │ │          Q4 Title ◆ │
 *   │ ─────               │ │               ───── │
 *   │ • item 1            │ │ • item 1            │
 *   │ • item 2            │ │ • item 2            │
 *   │      (light blue)   │ │      (light orange) │
 *   └─────────────────────┘ └─────────────────────┘
 *
 * 用法:
 *   node matrix.js                    → 渲染 configs/matrix/ 下所有
 *   node matrix.js swot               → 渲染指定配置
 */

const { resetSeed, getColor, setStyle, setTheme, themeColor, estimateTextWidth, text, rect, line, arrow, ellipse, wrapExcalidraw } = require('../lib/elements');
const { titleBlock } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  canvasWidth: 920,
  paddingX: 40,
  titleY: 20,
  gridY: 80,            // top of grid (auto-adjusted if xAxis exists)
  cellW: 375,           // cell width
  cellH: 260,           // cell height
  gap: 14,              // gap between cells
  cellPad: 24,          // cell internal padding
  cellRadius: 12,       // rounded corners
  titleFontSize: 22,
  itemFontSize: 13,
  itemLineH: 22,
  separatorW: 50,
  axisLabelFontSize: 14,
  yAxisW: 50,           // width reserved for Y-axis labels
  xAxisH: 28,           // height reserved for X-axis labels
  axisGap: 8,           // gap between axis labels and grid
};

function generateMatrix(config) {
  resetSeed();
  if (config.style) setStyle(config.style);
  if (config.theme) setTheme(config.theme);

  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const quadrants = config.quadrants || [];
  const elements = [];

  const hasXAxis = config.xAxis && (config.xAxis.left || config.xAxis.right);
  const hasYAxis = config.yAxis && (config.yAxis.top || config.yAxis.bottom);

  // Reserve space for axis labels
  const yAxisOffset = hasYAxis ? L.yAxisW + L.axisGap : 0;
  const xAxisOffset = hasXAxis ? L.xAxisH + L.axisGap : 0;

  // Auto-calculate canvas width from cells + axis
  const totalW = L.cellW * 2 + L.gap + L.paddingX * 2 + yAxisOffset;
  const canvasW = Math.max(L.canvasWidth, totalW);
  const gridX = (canvasW - L.cellW * 2 - L.gap + yAxisOffset) / 2;
  const gridY = L.gridY + xAxisOffset;

  // ─── Title ───
  const tb = titleBlock('mx', canvasW / 2, L.titleY, config.title, null, { titleFontSize: 26 });
  elements.push(...tb.elements);

  // ─── Axis cross lines + end labels ───
  const gridTotalW = L.cellW * 2 + L.gap;
  const gridTotalH = L.cellH * 2 + L.gap;
  const centerX = gridX + gridTotalW / 2;
  const centerY = gridY + gridTotalH / 2;
  const axisOverhang = 30; // how far axes extend beyond the grid
  const axisColor = themeColor('axis');

  if (hasXAxis || hasYAxis) {
    // Horizontal axis line (left ← → right)
    const hLineLeft = gridX - axisOverhang;
    const hLineRight = gridX + gridTotalW + axisOverhang;
    elements.push(line('axis_h', hLineLeft, centerY,
      [[0, 0], [hLineRight - hLineLeft, 0]], {
        stroke: axisColor, strokeWidth: 2, roughness: 0, opacity: 60,
      }));

    // Vertical axis line (top ↑ → bottom ↓)
    const vLineTop = gridY - axisOverhang;
    const vLineBottom = gridY + gridTotalH + axisOverhang;
    elements.push(line('axis_v', centerX, vLineTop,
      [[0, 0], [0, vLineBottom - vLineTop]], {
        stroke: axisColor, strokeWidth: 2, roughness: 0, opacity: 60,
      }));
  }

  // X-axis labels at left/right ends
  if (hasXAxis) {
    if (config.xAxis.left) {
      const lw = estimateTextWidth(config.xAxis.left, L.axisLabelFontSize, 1);
      elements.push(text('xaxis_left', gridX - axisOverhang - lw - 8, centerY - 10, lw + 10, 22, config.xAxis.left, {
        fontSize: L.axisLabelFontSize, fontFamily: 1, color: themeColor('muted'), textAlign: 'right',
      }));
    }
    if (config.xAxis.right) {
      elements.push(text('xaxis_right', gridX + gridTotalW + axisOverhang + 8, centerY - 10, 100, 22, config.xAxis.right, {
        fontSize: L.axisLabelFontSize, fontFamily: 1, color: themeColor('muted'), textAlign: 'left',
      }));
    }
  }

  // Y-axis labels at top/bottom ends
  if (hasYAxis) {
    if (config.yAxis.top) {
      const tw = estimateTextWidth(config.yAxis.top, L.axisLabelFontSize, 1);
      elements.push(text('yaxis_top', centerX - tw / 2, gridY - axisOverhang - 24, tw + 10, 22, config.yAxis.top, {
        fontSize: L.axisLabelFontSize, fontFamily: 1, color: themeColor('muted'), textAlign: 'center',
      }));
    }
    if (config.yAxis.bottom) {
      const bw = estimateTextWidth(config.yAxis.bottom, L.axisLabelFontSize, 1);
      elements.push(text('yaxis_bottom', centerX - bw / 2, gridY + gridTotalH + axisOverhang + 6, bw + 10, 22, config.yAxis.bottom, {
        fontSize: L.axisLabelFontSize, fontFamily: 1, color: themeColor('muted'), textAlign: 'center',
      }));
    }
  }

  // ─── Cell positions ───
  // [0]=top-left, [1]=top-right, [2]=bottom-left, [3]=bottom-right
  const cells = [
    { col: 0, row: 0 },
    { col: 1, row: 0 },
    { col: 0, row: 1 },
    { col: 1, row: 1 },
  ];

  cells.forEach(({ col, row }, qi) => {
    if (qi >= quadrants.length) return;
    const q = quadrants[qi];
    const c = getColor(q.color || 'blue');
    const qid = `q${qi}`;

    const cellX = gridX + col * (L.cellW + L.gap);
    const cellY = gridY + row * (L.cellH + L.gap);
    const isRight = col === 1;

    // ─── Background cell ───
    elements.push(rect(`${qid}_bg`, cellX, cellY, L.cellW, L.cellH, {
      stroke: 'transparent',
      bg: c.bgLight || c.bg,
      strokeWidth: 0,
      roughness: 0,
      opacity: 60,
    }));

    // ─── Title (top-left for left column, top-right for right column) ───
    const titleText = q.title || '';
    const titleW = estimateTextWidth(titleText, L.titleFontSize, 1);
    const titleX = isRight
      ? cellX + L.cellW - L.cellPad - titleW - 10
      : cellX + L.cellPad;
    const titleY = cellY + L.cellPad;

    elements.push(text(`${qid}_title`, titleX, titleY, titleW + 10, 30, titleText, {
      fontSize: L.titleFontSize, fontFamily: 1, color: c.stroke,
      textAlign: isRight ? 'right' : 'left',
    }));

    // ─── Separator line under title ───
    const sepX = isRight
      ? cellX + L.cellW - L.cellPad - L.separatorW
      : cellX + L.cellPad;
    const sepY = titleY + 32;

    elements.push(line(`${qid}_sep`, sepX, sepY,
      [[0, 0], [L.separatorW, 0]], {
        stroke: c.stroke, strokeWidth: 2, roughness: 0, opacity: 50,
      }));

    // ─── Items ───
    const items = q.items || [];
    if (items.length) {
      const bulletsText = items.map(item => `• ${item}`).join('\n');
      const bulletsH = items.length * L.itemLineH + 4;
      const itemX = cellX + L.cellPad;
      const itemY = sepY + 14;

      elements.push(text(`${qid}_items`, itemX, itemY,
        L.cellW - L.cellPad * 2, bulletsH, bulletsText, {
          fontSize: L.itemFontSize, color: themeColor('label'), textAlign: 'left',
        }));
    }
  });

  return wrapExcalidraw(elements);
}

module.exports = { generateMatrix };

// ─── CLI ───
if (require.main === module) {
  runGenerator('matrix', generateMatrix, c => `${c.quadrants.length} quadrants`);
}
