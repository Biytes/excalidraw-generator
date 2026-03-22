#!/usr/bin/env node
/**
 * Excalidraw 柱状图生成器（实验性）
 *
 * 用法:
 *   node barchart.js                     → 渲染 configs/barchart/ 下所有
 *   node barchart.js api-response        → 渲染指定配置
 */

const { resetSeed, setStyle, getColor, estimateTextWidth, text, rect, line, wrapExcalidraw } = require('../lib/elements');
const { titleBlock } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  canvasWidth: 800,
  chartHeight: 300,
  paddingLeft: 100,
  paddingRight: 40,
  paddingTop: 100,
  paddingBottom: 60,
  barGap: 15,
  yLabelCount: 5,
};

function generateBarchart(config) {
  resetSeed();
  if (config.style) setStyle(config.style);
  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const elements = [];
  const data = config.data || [];
  const maxVal = config.yMax || Math.ceil(Math.max(...data.map(d => d.value)) * 1.15);
  const minVal = config.yMin || 0;

  const chartLeft = L.paddingLeft;
  const chartRight = L.canvasWidth - L.paddingRight;
  const chartTop = L.paddingTop;
  const chartBottom = L.paddingTop + L.chartHeight;
  const chartW = chartRight - chartLeft;

  // 标题
  const tb = titleBlock('bar', L.canvasWidth / 2, 20, config.title, config.subtitle, {
    titleFontSize: 28, subtitleFontSize: 13,
  });
  elements.push(...tb.elements);

  // Y 轴 + 网格线
  elements.push(line('y_axis', chartLeft, chartTop, [[0, 0], [0, L.chartHeight]], {
    stroke: '#dee2e6', strokeWidth: 1, roughness: 0,
  }));
  elements.push(line('x_axis', chartLeft, chartBottom, [[0, 0], [chartW, 0]], {
    stroke: '#dee2e6', strokeWidth: 1, roughness: 0,
  }));

  for (let i = 0; i <= L.yLabelCount; i++) {
    const val = minVal + (maxVal - minVal) * (i / L.yLabelCount);
    const y = chartBottom - (i / L.yLabelCount) * L.chartHeight;
    // 网格线
    if (i > 0) {
      elements.push(line(`grid_${i}`, chartLeft, y, [[0, 0], [chartW, 0]], {
        stroke: '#f1f3f5', strokeWidth: 1, roughness: 0,
      }));
    }
    // Y 标签
    const label = Number.isInteger(val) ? String(val) : val.toFixed(0);
    elements.push(text(`yl_${i}`, chartLeft - 55, y - 8, 50, 16, label, {
      fontSize: 11, color: '#868e96', textAlign: 'right',
    }));
  }

  // Y 轴标题
  if (config.yLabel) {
    elements.push(text('y_title', 10, chartTop + L.chartHeight / 2 - 30, 60, 16, config.yLabel, {
      fontSize: 11, color: '#868e96', textAlign: 'center',
    }));
  }

  // 柱子
  const barCount = data.length;
  const totalGap = L.barGap * (barCount + 1);
  const autoBarW = (chartW - totalGap) / barCount;
  const barW = L.barWidth || autoBarW;
  // 如果指定了固定宽度，居中排列
  const totalBarsW = barW * barCount + L.barGap * (barCount + 1);
  const barsStartX = L.barWidth ? chartLeft + (chartW - totalBarsW) / 2 : chartLeft;

  data.forEach((d, i) => {
    const c = getColor(d.color || config.barColor || 'blue');
    const barH = ((d.value - minVal) / (maxVal - minVal)) * L.chartHeight;
    const x = barsStartX + L.barGap + i * (barW + L.barGap);
    const y = chartBottom - barH;

    const barId = `bar_${i}`;
    const txtId = `${barId}_t`;

    elements.push(rect(barId, x, y, barW, barH, {
      stroke: c.stroke, bg: c.fill || c.bg, textId: txtId,
    }));

    // 数值标签
    if (config.showValues !== false) {
      elements.push(text(`val_${i}`, x + barW / 2 - 15, y - 18, 30, 14, String(d.value), {
        fontSize: 11, color: c.stroke, textAlign: 'center',
      }));
    }

    // X 标签
    elements.push(text(`xl_${i}`, x + barW / 2 - 30, chartBottom + 8, 60, 16, d.label, {
      fontSize: 11, color: '#495057', textAlign: 'center',
    }));
  });

  return wrapExcalidraw(elements);
}

module.exports = { generateBarchart };

// ─── CLI ───
if (require.main === module) {
  runGenerator('barchart', generateBarchart, c => `${c.data.length} bars`);
}
