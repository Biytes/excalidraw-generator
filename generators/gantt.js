#!/usr/bin/env node
/**
 * Excalidraw 甘特图生成器（模块化架构）
 *
 * 渐进式 config：
 *   Basic:    title + groups/tasks              → 5 行出图
 *   Medium:   + today + months + legend          → 标记增强
 *   Advanced: + phases + columns + subtasks + separators → 跨季度多阶段
 *
 * 用法:
 *   node gantt.js                     → 渲染 configs/gantt/ 下所有 JSON
 *   node gantt.js wallet-sdk          → 渲染 configs/gantt/wallet-sdk.json
 */

const { resetSeed, setStyle, setTheme, isDark, themeColor, getColor, contrastText, text, rect, line, ellipse, arrow, wrapExcalidraw } = require('../lib/elements');
const { runGenerator } = require('../lib/cli');

// ─── 默认布局 ───
const DEFAULT_LAYOUT = {
  canvasWidth: 1400,
  labelWidth: 120,
  paddingRight: 40,
  rowHeight: 82,
  barHeight: 38,
  barGap: 5,
  barPad: 0,               // bar 距虚线的 padding（0=不加，6=推荐）
  dateFontSize: 10,
  barFontSize: 14,
  // Advanced
  subRowHeight: 42,
  subBarHeight: 26,
  subBarFontSize: 10,
  phaseH: 44,
  phaseGap: 12,
  separatorWidth: 2,
  columnDescFontSize: 10,
  weeklyGrid: false,        // 启用周网格线（每月4等分）
  columnLabelAlign: 'center', // 列标签对齐：right 或 center
  axisExtend: false,        // 横线延伸到左侧标签区
  phasePlacement: 'dates',  // phase 定位：columns（按列边界）或 dates（按日期）
};

const toTs = (d) => new Date(d).getTime();
const fmtDate = (d) => { const dt = new Date(d); return `${dt.getMonth()+1}/${dt.getDate()}`; };

// ─── 渲染上下文 ───
function createCtx(config) {
  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const canvasLeft = L.labelWidth + 20;
  const canvasRight = L.canvasWidth - L.paddingRight;

  // 时间范围
  const allDates = [];
  config.groups.forEach(g => {
    (g.tasks || []).forEach(t => { allDates.push(t.start, t.end); });
    (g.subtasks || []).forEach(t => { allDates.push(t.start, t.end); });
  });
  if (config.phases) config.phases.forEach(p => { allDates.push(p.start, p.end); });
  const sorted = [...allDates].sort();
  const minDate = config.timeRange?.[0] || sorted[0];
  const maxDate = config.timeRange?.[1] || sorted[sorted.length - 1];
  const pad = (toTs(maxDate) - toTs(minDate)) * 0.02;
  const minTs = toTs(minDate) - pad;
  const maxTs = toTs(maxDate) + pad;

  return {
    elements: [],
    curY: 20,
    axisY: 0,
    groupTops: [],
    groupBottoms: [],
    barPositions: {},   // task name → { x1, x2, midY, rowY, barH }
    L,
    canvasLeft,
    canvasRight,
    xOf: (d) => canvasLeft + ((toTs(d) - minTs) / (maxTs - minTs)) * (canvasRight - canvasLeft),
  };
}

// ─── 模块化渲染函数 ───

function renderTitle(ctx, config) {
  ctx.titleY = ctx.curY; // 记录标题起始 y，供 legend 对齐
  if (config.title) {
    const tw = config.title.length * 18;
    const cx = (ctx.canvasLeft + ctx.canvasRight) / 2;
    ctx.elements.push(text('title', cx - tw / 2, ctx.curY, tw, 35, config.title, {
      fontSize: 28, fontFamily: 1, color: themeColor('title'),
    }));
    ctx.curY += 42;
  }
  if (config.subtitle) {
    const sw = config.subtitle.length * 9;
    const cx = (ctx.canvasLeft + ctx.canvasRight) / 2;
    ctx.elements.push(text('subtitle', cx - sw / 2, ctx.curY, sw, 20, config.subtitle, {
      fontSize: 14, color: themeColor('subtitle'),
    }));
    ctx.curY += 28;
  }
  ctx.curY += 10;
}

function renderPhases(ctx, config) {
  if (!config.phases) return;
  const phaseY = ctx.curY;
  const placement = ctx.L.phasePlacement || 'dates';
  const cols = config.columns || config.months;

  // 预计算列位置映射（用于 columns 定位模式）
  const colXMap = {};
  if (cols) {
    cols.forEach(col => { colXMap[col.label] = ctx.xOf(col.date); });
  }

  const G = ctx.L.phaseGap / 2;

  config.phases.forEach((phase, i) => {
    const c = getColor(phase.color || 'blue');
    let x1, x2;

    if (placement === 'columns' && phase.startCol && phase.endCol && colXMap[phase.startCol] !== undefined) {
      // 按列边界定位
      x1 = colXMap[phase.startCol] + G;
      x2 = colXMap[phase.endCol] ? colXMap[phase.endCol] - G : ctx.canvasRight;
    } else {
      // 按日期定位（旧模式）
      x1 = ctx.xOf(phase.start);
      x2 = ctx.xOf(phase.end);
    }

    const w = Math.max(x2 - x1, 40);
    const phaseId = `phase_${i}`;
    const txtId = `${phaseId}_t`;
    ctx.elements.push(rect(phaseId, x1, phaseY, w, ctx.L.phaseH, {
      stroke: c.stroke, bg: c.bg, strokeStyle: 'dashed', strokeWidth: 2,
      opacity: placement === 'columns' ? 85 : 50, textId: txtId,
    }));
    ctx.elements.push(text(txtId, x1 + 10, phaseY + ctx.L.phaseH / 2 - 8, w - 20, 16, phase.name, {
      fontSize: placement === 'columns' ? 22 : 14,
      fontFamily: 1, color: c.text || c.stroke, containerId: phaseId,
      textAlign: 'center', verticalAlign: 'middle',
    }));
  });
  ctx.curY += ctx.L.phaseH + ctx.L.phaseGap;
  ctx.phaseBottomY = ctx.curY;  // 供 legend 定位：phases 下方
}

function renderColumns(ctx, config) {
  // columns 或 months（向后兼容）
  const cols = config.columns || config.months;
  if (!cols) return;

  const align = ctx.L.columnLabelAlign || 'center';
  ctx.colDotY = ctx.curY;  // 记录圆点 Y 坐标，供竖线用

  cols.forEach((col, i) => {
    const x = ctx.xOf(col.date);
    // 顶部圆点
    ctx.elements.push(ellipse(`col_dot_${i}`, x - 3, ctx.curY - 2, 6, 6, {
      stroke: themeColor('colDot'), bg: themeColor('colDot'),
    }));
    // 标签
    if (align === 'right') {
      // 虚线右侧，大号字
      const labelColor = isDark() ? '#d0d8e0' : '#333';
      ctx.elements.push(text(`col_${i}`, x + 8, ctx.curY + 14, 80, 28, col.label, {
        fontSize: 22, fontFamily: 3, color: labelColor, textAlign: 'left',
      }));
    } else {
      // 居中（旧模式）
      ctx.elements.push(text(`col_${i}`, x - 30, ctx.curY + 6, 60, 20, col.label, {
        fontSize: 14, fontFamily: 1, color: themeColor('muted'), textAlign: 'center',
      }));
    }
    // 描述（columns 专有）
    if (col.desc) {
      if (align === 'right') {
        const dw = col.desc.length * 7 + 10;
        const descColor = isDark() ? '#708090' : '#999';
        ctx.elements.push(text(`col_desc_${i}`, x + 8, ctx.curY + 44, dw, 16, col.desc, {
          fontSize: 11, fontFamily: 3, color: descColor, textAlign: 'left',
        }));
      } else {
        const dw = col.desc.length * ctx.L.columnDescFontSize * 0.62 + 10;
        ctx.elements.push(text(`col_desc_${i}`, x - dw / 2, ctx.curY + 26, dw, 14, col.desc, {
          fontSize: ctx.L.columnDescFontSize, color: themeColor('muted'), textAlign: 'center',
        }));
      }
    }
  });

  ctx.curY += (config.columns && align === 'right') ? 64 : (config.columns ? 42 : 22);
}

function renderAxis(ctx) {
  ctx.axisY = ctx.curY;
  const x0 = ctx.L.axisExtend ? 5 : ctx.canvasLeft;
  const w = (ctx.L.axisExtend ? ctx.canvasRight + 30 : ctx.canvasRight) - x0;
  const axisColor = ctx.L.axisExtend ? (isDark() ? '#666' : '#999') : themeColor('axis');
  ctx.elements.push(line('axis', x0, ctx.axisY,
    [[0, 0], [w, 0]],
    { stroke: axisColor, strokeWidth: ctx.L.axisExtend ? 2 : 1, roughness: 0 }
  ));
  ctx.curY += 16;
}

function renderBar(ctx, task, rowY, barH, fontSize, gi, ti, prefix, padOverride, groupColor) {
  const c = getColor(task.status || task.color || groupColor || 'active');
  const rawX1 = ctx.xOf(task.start), rawX2 = ctx.xOf(task.end);
  const defaultPad = ctx.L.barPad || 0;
  const padL = padOverride ? (padOverride.left ?? defaultPad) : defaultPad;
  const padR = padOverride ? (padOverride.right ?? defaultPad) : defaultPad;
  const x1 = rawX1 + padL;
  const barW = Math.max(rawX2 - rawX1 - padL - padR, 20);
  const x2 = x1 + barW;  // bar 右边缘
  const barId = `${prefix}_${gi}_${ti}`, txtId = `${barId}_t`;

  const fullLabel = task.done ? `${task.name}  \u2713` : task.name;
  const availW = barW - 10;

  // shortName 逻辑
  const fitsAtMin = fullLabel.length * 9 * 0.62 <= availW;
  const useShort = !fitsAtMin && task.shortName;

  let barLabel, barFontSize;
  if (useShort) {
    barLabel = task.shortName;
    barFontSize = fontSize;
    const shortW = barLabel.length * barFontSize * 0.62;
    if (shortW > availW) barFontSize = Math.max(9, Math.floor(availW / (barLabel.length * 0.62)));
  } else {
    barLabel = fullLabel;
    barFontSize = fontSize;
    const estW = fullLabel.length * fontSize * 0.62;
    if (estW > availW && fontSize > 9) barFontSize = Math.max(9, Math.floor(availW / (fullLabel.length * 0.62)));
  }

  const isSub = prefix === 'sub';
  const statusKey = task.status || '';
  let barBg, barOpacity = 100;
  if (isSub) {
    barBg = c.bgLight || c.bg;
    barOpacity = 75;
  } else if (statusKey === 'done') {
    barBg = c.bg;           // 最浅 — 视觉退后
  } else if (statusKey === 'pending') {
    barBg = c.fill || c.bg;
    barOpacity = 70;         // 半透明 — 次要
  } else {
    barBg = c.fill || c.bg;  // 饱和 — 突出
  }
  const barStroke = isSub ? (c.bg || c.stroke) : c.stroke;
  ctx.elements.push(rect(barId, x1, rowY, barW, barH, { stroke: barStroke, bg: barBg, textId: txtId, opacity: barOpacity }));
  ctx.elements.push(text(txtId, x1 + 5, rowY + barH / 2 - 8, availW, 16, barLabel, {
    fontSize: barFontSize, color: contrastText(barBg, c.text), containerId: barId, textAlign: 'center', verticalAlign: 'middle',
  }));

  // shortName 标注
  if (useShort) {
    const annoFontSize = 8;
    const annoW = fullLabel.length * annoFontSize * 0.62 + 10;
    ctx.elements.push(text(`anno_${prefix}_${gi}_${ti}`, x1, rowY - 14, annoW, 12, fullLabel, {
      fontSize: annoFontSize, color: themeColor('muted'), textAlign: 'left',
    }));
  }

  // 时间标注（startLabel / endLabel）
  if (task.startLabel || task.endLabel) {
    const timeY = rowY + barH + 2;
    const timeFontSize = isSub ? 9 : ctx.L.dateFontSize;
    const charW = timeFontSize * 0.7;
    const timeColor = themeColor('muted');
    const startW = task.startLabel ? task.startLabel.length * charW + 4 : 0;
    const endW = task.endLabel ? task.endLabel.length * charW + 4 : 0;

    // 短 bar 检测：两个标注放不下时合并居中
    if (task.startLabel && task.endLabel && startW + endW + 4 > barW) {
      const merged = `${task.startLabel}-${task.endLabel}`;
      const mw = merged.length * charW + 4;
      ctx.elements.push(text(`${barId}_tm`, x1 + (barW - mw) / 2, timeY, mw, 14, merged, {
        fontSize: timeFontSize, color: timeColor, textAlign: 'center',
      }));
    } else {
      if (task.startLabel) {
        ctx.elements.push(text(`${barId}_ts`, x1, timeY, startW, 14, task.startLabel, {
          fontSize: timeFontSize, color: timeColor, textAlign: 'left',
        }));
      }
      if (task.endLabel) {
        ctx.elements.push(text(`${barId}_te`, x2 - endW, timeY, endW, 14, task.endLabel, {
          fontSize: timeFontSize, color: timeColor, textAlign: 'right',
        }));
      }
    }
  }

  // 存储 bar 位置供依赖箭头使用
  if (task.name) {
    ctx.barPositions[task.name] = { x1, x2, midY: rowY + barH / 2, rowY, barH };
  }

  return { x1, x2, barX1: x1, barX2: x2, start: task.start, end: task.end };
}

// 相邻 bar 日期标签去重：相邻 bar 间隔 ≤1 天时，移除前一个 bar 的 _te 标签
// 铁律：日期标在交界点，不标每个 bar 的起止。相邻 ≤1 天只标一个日期。
function dedupAdjacentDateLabels(ctx, rowTasks, gi, r, prefix) {
  const ONE_DAY = 86400000;
  for (let ti = 0; ti < rowTasks.length - 1; ti++) {
    const curr = rowTasks[ti];
    const next = rowTasks[ti + 1];
    const gap = toTs(next.start) - toTs(curr.end);
    if (gap >= 0 && gap <= ONE_DAY) {
      // 移除 curr 的 _te 标签（保留 next 的 _ts 作为交界点日期）
      const teId = prefix ? `bar_${gi}_${prefix}${r}_${ti}_te` : `bar_${gi}_${r}_${ti}_te`;
      const tmId = prefix ? `bar_${gi}_${prefix}${r}_${ti}_tm` : `bar_${gi}_${r}_${ti}_tm`;
      ctx.elements = ctx.elements.filter(el => el.id !== teId && el.id !== tmId);
    }
  }
}

// 相邻 task pad 计算：end === next.start 时去掉中间 pad 让 bar 无缝衔接
function computeAdjacentPads(sortedTasks) {
  return sortedTasks.map((task, i) => {
    const pad = {};
    if (i > 0) {
      const prev = sortedTasks[i - 1];
      if (prev.end === task.start) pad.left = 0;
    }
    if (i < sortedTasks.length - 1) {
      const next = sortedTasks[i + 1];
      if (task.end === next.start) pad.right = 0;
    }
    return Object.keys(pad).length > 0 ? pad : undefined;
  });
}

function renderGroups(ctx, config) {
  config.groups.forEach((group, gi) => {
    const groupStartY = ctx.curY;
    ctx.groupTops.push(ctx.curY);

    // 主 tasks — 按 row 分行（无 row 字段时全部 row=1，兼容旧 config）
    const tasks = group.tasks || [];
    const hasRowField = tasks.some(t => t.row !== undefined);

    if (hasRowField) {
      // 新模式：按 row 分行渲染
      const maxRow = Math.max(...tasks.map(t => t.row || 1));
      for (let r = 1; r <= maxRow; r++) {
        const rowTasks = tasks.filter(t => (t.row || 1) === r).sort((a, b) => toTs(a.start) - toTs(b.start));
        const pads = computeAdjacentPads(rowTasks);
        rowTasks.forEach((task, ti) => {
          renderBar(ctx, task, ctx.curY, ctx.L.barHeight, ctx.L.barFontSize, gi, `r${r}_${ti}`, 'bar', pads[ti], group.color);
        });
        dedupAdjacentDateLabels(ctx, rowTasks, gi, r, 'r');
        ctx.curY += ctx.L.rowHeight;
      }
    } else {
      // 旧模式：自动检测重叠，重叠的 task 自动拆行
      const hasAnyLabel = tasks.some(t => t.startLabel || t.endLabel);
      const sortedTasks = [...tasks].sort((a, b) => toTs(a.start) - toTs(b.start));

      // 贪心分行：每个 task 放入第一个不冲突的行
      const autoRows = []; // autoRows[r] = [{ start, end }]
      const taskRows = new Map(); // task index → row index
      sortedTasks.forEach((task, ti) => {
        const ts = toTs(task.start), te = toTs(task.end);
        let placed = false;
        for (let r = 0; r < autoRows.length; r++) {
          const conflict = autoRows[r].some(t => !(te <= t.start || ts >= t.end));
          if (!conflict) {
            autoRows[r].push({ start: ts, end: te });
            taskRows.set(ti, r);
            placed = true;
            break;
          }
        }
        if (!placed) {
          autoRows.push([{ start: ts, end: te }]);
          taskRows.set(ti, autoRows.length - 1);
        }
      });

      const numRows = autoRows.length;
      // 按行渲染
      for (let r = 0; r < numRows; r++) {
        const rowTasks = sortedTasks.filter((_, ti) => taskRows.get(ti) === r);
        const pads = computeAdjacentPads(rowTasks);
        rowTasks.forEach((task, rti) => {
          renderBar(ctx, task, ctx.curY, ctx.L.barHeight, ctx.L.barFontSize, gi, `${r}_${rti}`, 'bar', pads[rti], group.color);
        });
        dedupAdjacentDateLabels(ctx, rowTasks, gi, r, '');

        // 自动日期标签：每行渲染该行 task 的日期
        if (!hasAnyLabel) {
          const rowTasksAll = rowTasks;
          const datesToRender = [];
          rowTasksAll.forEach(task => {
            datesToRender.push({ date: task.start, x: ctx.xOf(task.start), side: 'left' });
            datesToRender.push({ date: task.end, x: ctx.xOf(task.end), side: 'right' });
          });
          // 按 x 排序，像素距离太近的日期合并（保留后者，因为它是分割节点）
          datesToRender.sort((a, b) => a.x - b.x);
          const minGap = 25; // 日期标签最小间距 px
          const filtered = [];
          datesToRender.forEach(item => {
            if (filtered.length === 0) { filtered.push(item); return; }
            const prev = filtered[filtered.length - 1];
            if (Math.abs(item.x - prev.x) < minGap) {
              // 太近 → 合并为居中标签（用后面的日期，通常是分割节点）
              prev.date = item.date;
              prev.x = (prev.x + item.x) / 2;
              prev.side = 'center';
            } else {
              filtered.push(item);
            }
          });
          const rendered = new Set();
          filtered.forEach(({ date, x, side }) => {
            if (rendered.has(date)) return;
            rendered.add(date);
            const lx = side === 'center' ? x - 14 : (side === 'left' ? x - 3 : x - 22);
            ctx.elements.push(text(`d_${gi}_${r}_${date.replace(/-/g, '')}`, lx, ctx.curY + ctx.L.barHeight + 4, 28, 14, fmtDate(date), {
              fontSize: ctx.L.dateFontSize, color: themeColor('muted'),
            }));
          });
        }

        ctx.curY += ctx.L.rowHeight;
      }
    }

    // 左侧标签 — 渲染完所有行后，垂直居中于整组
    const groupEndY = ctx.curY;
    const labelText = group.label || group.name;
    const labelLines = labelText.split('\n').length;
    const labelH = labelLines * 17;
    const labelY = groupStartY + (groupEndY - groupStartY - ctx.L.rowHeight) / 2 + 4;
    ctx.elements.push(text(`row_${gi}`, 10, labelY, ctx.L.labelWidth, labelH, labelText, {
      fontSize: labelLines > 1 ? 11 : 14, textAlign: 'right', color: themeColor('label'),
    }));

    // subtasks（按 row 分行）
    const subStartY = ctx.curY;
    if (group.subtasks && group.subtasks.length > 0) {
      const maxRow = Math.max(...group.subtasks.map(t => t.row || 1));
      for (let r = 1; r <= maxRow; r++) {
        const rowTasks = group.subtasks.filter(t => (t.row || 1) === r).sort((a, b) => toTs(a.start) - toTs(b.start));
        const pads = computeAdjacentPads(rowTasks);
        rowTasks.forEach((task, ti) => {
          renderBar(ctx, task, ctx.curY, ctx.L.subBarHeight, ctx.L.subBarFontSize, gi, `sub${r}_${ti}`, 'sub', pads[ti], group.color);
        });
        ctx.curY += ctx.L.subRowHeight;
      }
    }

    // label2：渲染在 subtask 区域中部
    if (group.label2) {
      const subMidY = (subStartY + ctx.curY) / 2;
      const l2Lines = group.label2.split('\n').length;
      const l2H = l2Lines * 15;
      ctx.elements.push(text(`row2_${gi}`, 10, subMidY - l2H / 2, ctx.L.labelWidth, l2H, group.label2, {
        fontSize: 11, textAlign: 'right', color: themeColor('label'),
      }));
    }

    ctx.groupBottoms.push(ctx.curY);
  });
}

function renderSeparators(ctx, config) {
  if (!config.separators) return;
  const indices = config.separators === true
    ? ctx.groupBottoms.slice(0, -1).map((_, i) => i)
    : config.separators;

  const x0 = ctx.L.axisExtend ? 5 : ctx.canvasLeft - 10;
  const w = (ctx.L.axisExtend ? ctx.canvasRight + 30 : ctx.canvasRight + 10) - x0;
  const sepColor = ctx.L.axisExtend ? (isDark() ? '#555' : '#ccc') : themeColor('axis');

  indices.forEach(i => {
    const y = ctx.groupBottoms[i];
    if (y === undefined) return;
    ctx.elements.unshift(line(`sep_${i}`, x0, y - 4,
      [[0, 0], [w, 0]],
      { stroke: sepColor, strokeWidth: ctx.L.separatorWidth,
        strokeStyle: ctx.L.axisExtend ? 'dashed' : 'solid', roughness: 0 }
    ));
  });
}

function renderColumnLines(ctx, config) {
  const cols = config.columns;
  if (!cols) return;
  const bottomY = ctx.curY;
  // 竖线起始：如果有圆点区域，从圆点下方开始（不穿 phase 区）
  const vlTop = ctx.colDotY !== undefined ? ctx.colDotY + 10 : ctx.axisY;
  // 月份竖线：比 themeColor('grid') 更深，确保可见
  const colLineColor = isDark() ? '#555' : '#c0c0c0';
  const weekLineColor = isDark() ? '#444' : '#ddd';
  cols.forEach((col, i) => {
    const x = ctx.xOf(col.date);
    ctx.elements.unshift(line(`colline_${i}`, x, vlTop,
      [[0, 0], [0, bottomY - vlTop + 20]],
      { stroke: colLineColor, strokeWidth: 1, strokeStyle: 'dashed', roughness: 0 }
    ));
  });

  // 周网格线（每月 3 条，4 等分）
  if (ctx.L.weeklyGrid && cols.length > 1) {
    let weekIdx = 0;
    for (let ci = 0; ci < cols.length - 1; ci++) {
      const x0 = ctx.xOf(cols[ci].date);
      const x1 = ctx.xOf(cols[ci + 1].date);
      const span = x1 - x0;
      for (let j = 1; j <= 3; j++) {
        const x = x0 + (span * j) / 4;
        ctx.elements.unshift(line(`wl${weekIdx}`, x, ctx.axisY,
          [[0, 0], [0, bottomY - ctx.axisY]],
          { stroke: weekLineColor, strokeWidth: 1, strokeStyle: 'dashed', roughness: 0, opacity: 60 }
        ));
        weekIdx++;
      }
    }
  }
}

function renderToday(ctx, config) {
  if (!config.today) return;
  const tx = ctx.xOf(config.today);
  const bottomY = ctx.curY;
  ctx.elements.push(line('today', tx, ctx.axisY, [[0, 0], [0, bottomY - ctx.axisY]], {
    stroke: themeColor('todayLine'), strokeWidth: 2, strokeStyle: 'dashed',
  }));
  ctx.elements.push(text('today_lbl', tx - 22, bottomY + 5, 44, 16, 'Today', {
    fontSize: 12, color: themeColor('todayText'),
  }));
}

function renderLegend(ctx, config) {
  let legendItems = config.legend;
  if (!legendItems) {
    // 自动推断：如果 groups 有 color 字段，从 group 颜色生成图例
    const groupColors = (config.groups || [])
      .filter(g => g.color)
      .map(g => ({ label: g.label || g.name, color: g.color }));
    // 去重（同色只留一个）
    const seen = new Set();
    const unique = groupColors.filter(g => { if (seen.has(g.color)) return false; seen.add(g.color); return true; });
    if (unique.length > 0) {
      legendItems = unique;
    } else {
      // 从 task status 推断
      const statuses = new Set();
      (config.groups || []).forEach(g => (g.tasks || []).forEach(t => { if (t.status) statuses.add(t.status); }));
      if (statuses.size > 0) {
        legendItems = [...statuses].map(s => ({ label: s.charAt(0).toUpperCase() + s.slice(1), color: s }));
      } else {
        legendItems = [
          { label: 'Done', color: 'done' },
          { label: 'Active', color: 'active' },
          { label: 'Pending', color: 'pending' },
        ];
      }
    }
  }
  // 有 phases 时放到 phases 下方（columns 旁），否则与标题顶部平齐
  const itemH = 20;
  const legendX = ctx.canvasLeft;
  const legendY = ctx.phaseBottomY || ctx.titleY || 20;
  legendItems.forEach((item, i) => {
    const c = getColor(item.color);
    ctx.elements.push(rect(`leg_r_${i}`, legendX, legendY + i * itemH, 16, 14, {
      stroke: c.stroke, bg: c.fill || c.bg, strokeWidth: 1, roughness: 0,
    }));
    const labelW = item.label.length * 7.5 + 4;
    ctx.elements.push(text(`leg_t_${i}`, legendX + 24, legendY + i * itemH - 1, labelW, 16, item.label, {
      fontSize: 11, color: themeColor('label'),
    }));
  });
}

// ─── 依赖箭头 ───

function renderDependencies(ctx, config) {
  if (!config.dependencies) return;
  const gap = 10;  // bar 边缘留白
  const depColor = isDark() ? '#888' : '#666';

  config.dependencies.forEach((dep, i) => {
    const from = ctx.barPositions[dep.from];
    const to = ctx.barPositions[dep.to];
    if (!from || !to) return;

    // FS (Finish-to-Start): 从 from 右端 → to 左端
    const startX = from.x2 + gap;
    const startY = from.midY;
    const endX = to.x1 - gap;
    const endY = to.midY;
    const dx = endX - startX;
    const dy = endY - startY;

    let pts;
    if (Math.abs(dy) < 2) {
      // 同行 — 直线
      pts = [[0, 0], [dx, 0]];
    } else if (dx > 20) {
      // 常规：目标在右下/右上 — Z-bend（3 段）
      const midX = dx * 0.5;
      pts = [[0, 0], [midX, 0], [midX, dy], [dx, dy]];
    } else {
      // 重叠/反向：目标 start 在源 end 之前 — 4 点 S-bend
      // 路径：源右端 → 垂直到行间中点 → 水平到目标 x → 垂直到目标
      const halfDy = dy / 2;
      pts = [[0, 0], [0, halfDy], [dx, halfDy], [dx, dy]];
    }

    const color = dep.color ? getColor(dep.color).stroke : depColor;
    ctx.elements.push(arrow(`dep_${i}`, startX, startY, pts, {
      stroke: color,
      strokeWidth: dep.strokeWidth || 1.5,
      strokeStyle: dep.dashed ? 'dashed' : 'solid',
      roughness: 0,
    }));

    // 可选 label
    if (dep.label) {
      const lx = startX + dx * 0.5;
      const ly = startY + dy * 0.5 - 14;
      const lw = dep.label.length * 8 + 4;
      ctx.elements.push(text(`dep_lbl_${i}`, lx - lw / 2, ly, lw, 14, dep.label, {
        fontSize: 10, color: themeColor('muted'),
      }));
    }
  });
}

// ─── 后置背景渲染（unshift 到底层）───

function renderPhaseBackgrounds(ctx, config) {
  if (!config.phases) return;
  const bgElements = [];
  const topY = ctx.colDotY !== undefined ? ctx.colDotY - 5 : ctx.axisY;
  const bottomY = ctx.curY;
  const fullH = bottomY - topY + 10;

  const placement = ctx.L.phasePlacement || 'dates';
  const cols = config.columns || config.months;
  const colXMap = {};
  if (cols) {
    cols.forEach(col => { colXMap[col.label] = ctx.xOf(col.date); });
  }

  config.phases.forEach((phase, i) => {
    const c = getColor(phase.color || 'blue');
    let x1, x2;

    if (placement === 'columns' && phase.startCol && phase.endCol && colXMap[phase.startCol] !== undefined) {
      // 背景无缝拼接（不要 gap，gap 只给顶部 phase 条用）
      x1 = colXMap[phase.startCol];
      x2 = colXMap[phase.endCol] || (ctx.canvasRight + 30);
    } else {
      x1 = ctx.xOf(phase.start);
      x2 = ctx.xOf(phase.end);
    }

    const w = Math.max(x2 - x1, 40);
    bgElements.push(rect(`phasebg_${i}`, x1, topY, w, fullH, {
      stroke: 'transparent', bg: c.bgLight || c.bg, strokeWidth: 0,
      opacity: 40, roughness: 0,
    }));
  });
  ctx.elements.unshift(...bgElements);
}

function renderGroupBackgrounds(ctx, config) {
  // groupBackgrounds: true (全部) / false (不加) / [0,1] (指定索引)
  const gbConfig = config.groupBackgrounds;
  if (!gbConfig) return;  // undefined / false / null → 不渲染

  const bgElements = [];
  ctx.groupTops.forEach((top, i) => {
    const bottom = ctx.groupBottoms[i];
    if (bottom === undefined) return;
    // 如果指定了索引数组，只渲染指定的
    if (Array.isArray(gbConfig) && !gbConfig.includes(i)) return;
    const h = bottom - top;
    const bgColor = i % 2 === 0 ? themeColor('groupBgEven') : themeColor('groupBgOdd');
    bgElements.push(rect(`groupbg_${i}`, ctx.canvasLeft - 5, top - 2, ctx.canvasRight - ctx.canvasLeft + 10, h + 4, {
      stroke: 'transparent', bg: bgColor, strokeWidth: 0,
      opacity: 30, roughness: 0,
    }));
  });
  ctx.elements.unshift(...bgElements);
}

// ─── 主函数 ───
function generateGantt(config) {
  resetSeed();
  if (config.style) setStyle(config.style);
  if (config.theme) setTheme(config.theme);

  const ctx = createCtx(config);

  renderTitle(ctx, config);
  renderPhases(ctx, config);
  renderLegend(ctx, config);
  renderColumns(ctx, config);
  renderAxis(ctx);
  renderGroups(ctx, config);
  renderSeparators(ctx, config);
  renderColumnLines(ctx, config);
  renderDependencies(ctx, config);
  renderToday(ctx, config);

  // 后置：背景层（unshift 到数组头部，渲染在最底层）
  renderPhaseBackgrounds(ctx, config);
  renderGroupBackgrounds(ctx, config);

  return wrapExcalidraw(ctx.elements);
}

module.exports = { generateGantt };

// ─── CLI ───
if (require.main === module) {
  runGenerator('gantt', generateGantt, c => {
    const tc = c.groups.reduce((s, g) => s + (g.tasks || []).length + (g.subtasks || []).length, 0);
    return `${c.groups.length} groups, ${tc} tasks`;
  });
}
