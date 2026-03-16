#!/usr/bin/env node
/**
 * Excalidraw 甘特图生成器
 *
 * 用法:
 *   node gantt.js                     → 渲染 configs/gantt/ 下所有 JSON
 *   node gantt.js wallet-sdk          → 渲染 configs/gantt/wallet-sdk.json
 *   node gantt.js /path/to/custom.json
 */

const fs = require('fs');
const path = require('path');
const { resetSeed, setStyle, setTheme, themeColor, getColor, text, rect, line, ellipse, wrapExcalidraw } = require('../lib/elements');

// ─── 默认布局 ───
const DEFAULT_LAYOUT = {
  canvasWidth: 1400,
  labelWidth: 120,
  paddingRight: 40,
  titleY: 20, subtitleY: 60, axisY: 118, monthLabelY: 95,
  firstRowY: 134, rowHeight: 70, barHeight: 32, barGap: 5,
  dateFontSize: 10, barFontSize: 12,
};

const toTs = (d) => new Date(d).getTime();
const fmtDate = (d) => { const dt = new Date(d); return `${dt.getMonth()+1}/${dt.getDate()}`; };

function generateGantt(config) {
  resetSeed();
  if (config.style) setStyle(config.style);
  if (config.theme) setTheme(config.theme);
  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const canvasLeft = L.labelWidth + 20;
  const canvasRight = L.canvasWidth - L.paddingRight;
  const elements = [];

  // 时间范围
  const allDates = [];
  config.groups.forEach(g => g.tasks.forEach(t => { allDates.push(t.start, t.end); }));
  const sorted = [...allDates].sort();
  const minDate = config.timeRange?.[0] || sorted[0];
  const maxDate = config.timeRange?.[1] || sorted[sorted.length - 1];
  const pad = (toTs(maxDate) - toTs(minDate)) * 0.02;
  const minTs = toTs(minDate) - pad;
  const maxTs = toTs(maxDate) + pad;
  const xOf = (d) => canvasLeft + ((toTs(d) - minTs) / (maxTs - minTs)) * (canvasRight - canvasLeft);

  // 标题
  if (config.title) {
    const tw = config.title.length * 18;
    elements.push(text('title', (canvasLeft + canvasRight) / 2 - tw / 2, L.titleY, tw, 35, config.title, {
      fontSize: 28, fontFamily: 1, color: themeColor('title'),
    }));
  }
  if (config.subtitle) {
    const sw = config.subtitle.length * 9;
    elements.push(text('subtitle', (canvasLeft + canvasRight) / 2 - sw / 2, L.subtitleY, sw, 20, config.subtitle, {
      fontSize: 14, color: themeColor('subtitle'),
    }));
  }

  // 月份 + 时间轴
  if (config.months) {
    config.months.forEach((m, i) => {
      elements.push(text(`month_${i}`, xOf(m.date) - 20, L.monthLabelY, 40, 18, m.label, {
        fontSize: 13, color: themeColor('muted'),
      }));
    });
  }
  elements.push(line('axis', canvasLeft, L.axisY, [[0, 0], [canvasRight - canvasLeft, 0]], {
    stroke: themeColor('axis'), strokeWidth: 1, roughness: 0,
  }));

  // Groups & Bars
  config.groups.forEach((group, gi) => {
    const rowY = L.firstRowY + gi * L.rowHeight;
    elements.push(text(`row_${gi}`, 20, rowY + 6, L.labelWidth, 20, group.name, {
      fontSize: 14, textAlign: 'right', color: themeColor('label'),
    }));

    const datesToRender = [];
    const sharedDates = new Set();
    for (let i = 0; i < group.tasks.length - 1; i++) {
      if (group.tasks[i].end === group.tasks[i + 1].start) sharedDates.add(group.tasks[i].end);
    }

    group.tasks.forEach((task, ti) => {
      const c = getColor(task.status || task.color || 'active');
      const x1 = xOf(task.start), x2 = xOf(task.end);
      const gap = ti < group.tasks.length - 1 ? L.barGap : 0;
      const barW = Math.max(x2 - x1 - gap, 20);
      const barId = `bar_${gi}_${ti}`, txtId = `${barId}_t`;

      const fullLabel = task.done ? `${task.name}  \u2713` : task.name;
      const availW = barW - 10;
      let fontSize = L.barFontSize;
      let estTextW = fullLabel.length * fontSize * 0.62;

      // 判断是否放得下
      const fitsAtMin = fullLabel.length * 9 * 0.62 <= availW;
      const useShort = !fitsAtMin && task.shortName;

      let barLabel, barFontSize;
      if (useShort) {
        // bar 内放短名
        barLabel = task.shortName;
        barFontSize = L.barFontSize;
        // 短名也可能需要缩
        const shortW = barLabel.length * barFontSize * 0.62;
        if (shortW > availW) {
          barFontSize = Math.max(9, Math.floor(availW / (barLabel.length * 0.62)));
        }
      } else {
        barLabel = fullLabel;
        barFontSize = fontSize;
        if (estTextW > availW && fontSize > 9) {
          barFontSize = Math.max(9, Math.floor(availW / (fullLabel.length * 0.62)));
        }
      }

      elements.push(rect(barId, x1, rowY, barW, L.barHeight, { stroke: c.stroke, bg: c.bg, textId: txtId }));
      elements.push(text(txtId, x1 + 5, rowY + 6, availW, 20, barLabel, {
        fontSize: barFontSize, color: c.text, containerId: barId, textAlign: 'center', verticalAlign: 'middle',
      }));

      // 全名标注在 bar 上方（仅 shortName 模式）
      if (useShort) {
        const annoFontSize = 8;
        const annoW = fullLabel.length * annoFontSize * 0.62 + 10;
        elements.push(text(`anno_${gi}_${ti}`, x1, rowY - 14, annoW, 12, fullLabel, {
          fontSize: annoFontSize, color: themeColor('muted'), textAlign: 'left',
        }));
      }

      datesToRender.push({ date: task.start, x: x1, side: 'left' });
      datesToRender.push({ date: task.end, x: x2, side: 'right' });
    });

    const rendered = new Set();
    datesToRender.forEach(({ date, x, side }) => {
      if (rendered.has(date)) return;
      rendered.add(date);
      const isShared = sharedDates.has(date);
      const lx = isShared ? x - 14 : (side === 'left' ? x - 3 : x - 22);
      elements.push(text(`d_${gi}_${date.replace(/-/g, '')}`, lx, rowY + L.barHeight + 4, 28, 14, fmtDate(date), {
        fontSize: L.dateFontSize, color: themeColor('muted'),
      }));
    });
  });

  // Today
  if (config.today) {
    const tx = xOf(config.today);
    const bottomY = L.firstRowY + config.groups.length * L.rowHeight;
    elements.push(line('today', tx, L.axisY, [[0, 0], [0, bottomY - L.axisY]], {
      stroke: themeColor('todayLine'), strokeWidth: 2, strokeStyle: 'dashed',
    }));
    elements.push(text('today_lbl', tx - 22, bottomY + 5, 44, 16, 'Today', {
      fontSize: 12, color: themeColor('todayText'),
    }));
  }

  // Legend
  const legendItems = config.legend || [{ label: 'Done', color: 'done' }, { label: 'Active', color: 'active' }, { label: 'Pending', color: 'pending' }];
  const legendY = L.firstRowY + config.groups.length * L.rowHeight + 35;
  legendItems.forEach((item, i) => {
    const ix = canvasLeft + i * 120;
    const c = getColor(item.color);
    elements.push(ellipse(`leg_d_${i}`, ix, legendY + 3, 10, 10, { stroke: c.bg, bg: c.bg }));
    elements.push(text(`leg_t_${i}`, ix + 16, legendY, 60, 16, item.label, {
      fontSize: 11, color: themeColor('muted'),
    }));
  });

  return wrapExcalidraw(elements);
}

module.exports = { generateGantt };

// ─── CLI ───
if (require.main === module) {
  const configsDir = path.join(__dirname, '..', 'configs', 'gantt');
  const outputDir = path.join(__dirname, '..', 'output', 'excalidraw');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const arg = process.argv[2];
  let files = [];
  if (!arg) {
    files = fs.readdirSync(configsDir).filter(f => f.endsWith('.json')).map(f => ({ name: f.replace('.json', ''), path: path.join(configsDir, f) }));
  } else if (fs.existsSync(arg)) {
    files = [{ name: path.basename(arg, '.json'), path: arg }];
  } else if (fs.existsSync(path.join(configsDir, `${arg}.json`))) {
    files = [{ name: arg, path: path.join(configsDir, `${arg}.json`) }];
  } else { console.error(`Not found: ${arg}`); process.exit(1); }

  files.forEach(({ name, path: fp }) => {
    const config = JSON.parse(fs.readFileSync(fp, 'utf-8'));
    const result = generateGantt(config);
    const out = path.join(outputDir, `gantt-${name}.excalidraw`);
    fs.writeFileSync(out, JSON.stringify(result, null, 2));
    const tc = config.groups.reduce((s, g) => s + g.tasks.length, 0);
    console.log(`  gantt-${name}: ${result.elements.length} elements, ${config.groups.length} groups, ${tc} tasks`);
  });
}
