#!/usr/bin/env node
/**
 * Excalidraw 柱状图生成器（实验性）
 *
 * 用法:
 *   node barchart.js                     → 渲染 configs/barchart/ 下所有
 *   node barchart.js api-response        → 渲染指定配置
 */

const fs = require('fs');
const path = require('path');
const { resetSeed, setStyle, getColor, text, rect, line, wrapExcalidraw } = require('../lib/elements');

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
  if (config.title) {
    const tw = config.title.length * 16;
    elements.push(text('title', L.canvasWidth / 2 - tw / 2, 20, tw, 40, config.title, {
      fontSize: 28, fontFamily: 1, color: '#1e1e1e',
    }));
  }
  if (config.subtitle) {
    const sw = config.subtitle.length * 8;
    elements.push(text('subtitle', L.canvasWidth / 2 - sw / 2, 58, sw, 20, config.subtitle, {
      fontSize: 13, color: '#868e96',
    }));
  }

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
      stroke: c.stroke, bg: c.bg, textId: txtId,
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
  const configsDir = path.join(__dirname, '..', 'configs', 'barchart');
  const outputDir = path.join(__dirname, '..', 'output', 'excalidraw');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const arg = process.argv[2];
  let files = [];
  if (!arg) {
    if (!fs.existsSync(configsDir)) { console.log('  No barchart configs'); process.exit(0); }
    files = fs.readdirSync(configsDir).filter(f => f.endsWith('.json')).map(f => ({ name: f.replace('.json', ''), path: path.join(configsDir, f) }));
  } else if (fs.existsSync(arg)) {
    files = [{ name: path.basename(arg, '.json'), path: arg }];
  } else if (fs.existsSync(path.join(configsDir, `${arg}.json`))) {
    files = [{ name: arg, path: path.join(configsDir, `${arg}.json`) }];
  } else { console.error(`Not found: ${arg}`); process.exit(1); }

  files.forEach(({ name, path: fp }) => {
    const config = JSON.parse(fs.readFileSync(fp, 'utf-8'));
    const result = generateBarchart(config);
    const out = path.join(outputDir, `barchart-${name}.excalidraw`);
    fs.writeFileSync(out, JSON.stringify(result, null, 2));
    console.log(`  barchart-${name}: ${result.elements.length} elements, ${config.data.length} bars`);
  });
}
