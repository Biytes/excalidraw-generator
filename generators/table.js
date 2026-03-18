#!/usr/bin/env node
/**
 * Excalidraw 现代表格生成器
 *
 * 无框设计：只有水平分隔线，无竖线无格子边框
 * 彩色 header 文字 + 粗下划线 + 交替行背景
 *
 * 布局模板:
 *
 *                     Title
 *
 *     H1          H2          H3          H4      ← colored header text
 *   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━    ← thick header line
 *     v1          v2          v3          v4       ← data row (light bg)
 *   ──────────────────────────────────────────     ← thin separator
 *     v1          v2          v3          v4       ← data row
 *   ──────────────────────────────────────────
 *     v1          v2          v3          v4
 *
 * 用法:
 *   node table.js                     → 渲染 configs/table/ 下所有
 *   node table.js comparison          → 渲染指定配置
 */

const { resetSeed, getColor, setStyle, setTheme, themeColor, estimateTextWidth, text, rect, line, wrapExcalidraw } = require('../lib/elements');
const { titleBlock } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  canvasWidth: 900,
  paddingX: 60,
  titleY: 20,
  tableY: 80,           // top of header row
  rowH: 44,             // data row height
  headerH: 36,          // header text area height
  headerLineGap: 6,     // gap between header text and thick line
  cellPadX: 14,         // cell internal padding
  defaultColW: 150,     // default column width
  headerFontSize: 14,
  dataFontSize: 13,
  headerLineW: 3,       // thick line under header
  separatorW: 1,        // thin line between rows
};

function generateTable(config) {
  resetSeed();
  if (config.style) setStyle(config.style);
  if (config.theme) setTheme(config.theme);

  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const headers = config.headers || [];
  const rows = config.rows || [];
  const colCount = headers.length;
  const elements = [];

  // Column widths
  const colWidths = config.columnWidths || headers.map(() => L.defaultColW);
  while (colWidths.length < colCount) colWidths.push(L.defaultColW);

  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const tableX = L.paddingX;
  const hc = getColor(config.headerColor || 'blue');

  // ─── Title ───
  const tb = titleBlock('tbl', tableX + totalW / 2, L.titleY, config.title, null, { titleFontSize: 22 });
  elements.push(...tb.elements);

  // ─── Header text (no background, just colored text) ───
  let hx = tableX;
  headers.forEach((h, ci) => {
    const w = colWidths[ci];
    elements.push(text(`h_${ci}`, hx + L.cellPadX, L.tableY, w - L.cellPadX * 2, L.headerH, h, {
      fontSize: L.headerFontSize, fontFamily: 1, color: hc.stroke,
      textAlign: ci === 0 ? 'left' : 'center',
    }));
    hx += w;
  });

  // ─── Thick header underline ───
  const headerLineY = L.tableY + L.headerH + L.headerLineGap;
  elements.push(line('header_line', tableX, headerLineY,
    [[0, 0], [totalW, 0]], {
      stroke: hc.stroke, strokeWidth: L.headerLineW, roughness: 0, opacity: 80,
    }));

  // ─── Data rows ───
  const dataStartY = headerLineY + L.headerLineGap + 4;

  rows.forEach((row, ri) => {
    let rx = tableX;
    const ry = dataStartY + ri * L.rowH;
    const isEven = ri % 2 === 0;

    // ─── Striped row background (subtle, no border) ───
    if (isEven) {
      elements.push(rect(`row_bg_${ri}`, tableX, ry, totalW, L.rowH, {
        stroke: 'transparent',
        bg: themeColor('groupBgEven'),
        strokeWidth: 0,
        roughness: 0,
        opacity: 50,
      }));
    }

    // ─── Cell text ───
    row.forEach((cell, ci) => {
      if (ci >= colCount) return;
      const w = colWidths[ci];
      const cellId = `r${ri}_c${ci}`;

      let cellText = String(cell);
      let cellColor = themeColor('label');
      let cellFont = 3; // Cascadia

      // ✓ / ✗ markers get color
      if (cellText === '✓' || cellText === '✔') {
        cellColor = getColor('green').stroke;
        cellFont = 1;
      } else if (cellText === '✗' || cellText === '✘') {
        cellColor = getColor('red').stroke;
        cellFont = 1;
      }

      // First column = row header, use hand-drawn font + slightly darker
      if (ci === 0) {
        cellFont = 1;
        cellColor = themeColor('title');
      }

      elements.push(text(cellId, rx + L.cellPadX, ry + L.rowH / 2 - 7, w - L.cellPadX * 2, 14, cellText, {
        fontSize: L.dataFontSize, fontFamily: cellFont, color: cellColor,
        textAlign: ci === 0 ? 'left' : 'center',
      }));
      rx += w;
    });

    // ─── Thin separator line after each row (except last) ───
    if (ri < rows.length - 1) {
      const sepY = ry + L.rowH;
      elements.push(line(`sep_${ri}`, tableX, sepY,
        [[0, 0], [totalW, 0]], {
          stroke: themeColor('axis'), strokeWidth: L.separatorW, roughness: 0, opacity: 40,
        }));
    }
  });

  return wrapExcalidraw(elements);
}

module.exports = { generateTable };

// ─── CLI ───
if (require.main === module) {
  runGenerator('table', generateTable, c => `${c.headers.length} cols x ${c.rows.length} rows`);
}
