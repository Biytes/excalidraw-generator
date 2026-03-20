/**
 * layout.js — 声明式布局引擎
 *
 * 输入：nodes（带 col, row）+ edges（带 from, to）
 * 输出：每个 node 补上 x, y, w, h；每条 edge 补上 x, y, pts
 *
 * 三步：measure → place → route
 * 零依赖，纯计算。
 *
 * Route 使用 A* 网格寻路，保证边不穿过任何节点。
 */

const { estimateTextWidth } = require('./elements');
const nodeTypes = require('./node-types');

// ═══════════════════════════════════════════════════
// Step 1: MEASURE — 委托给 node-types 注册表
// ═══════════════════════════════════════════════════

const { measure } = nodeTypes;

// ═══════════════════════════════════════════════════
// Step 2: PLACE — 可插拔布局策略
// ═══════════════════════════════════════════════════

// ── gridPlace: 网格布局（flowchart/cardgrid/matrix/table/stepper/layered） ──

/**
 * @param {Array} nodes — 每个节点需要 { id, col, row, label, type, ... }
 * @param {Object} opts — { colGap, rowGap, padX, padY, startY }
 * @returns {{ positioned: Object<id, {x,y,w,h,...}>, totalW, totalH, colX, rowY, colWidths, rowHeights }}
 */
function gridPlace(nodes, opts = {}) {
  const colGap = opts.colGap || 50;
  const rowGap = opts.rowGap || 40;
  const padX   = opts.padX   || 60;
  const padY   = opts.padY   || 80;
  const startY = opts.startY || 0; // title 区域预留

  // 给每个节点测量尺寸
  const measured = nodes.map(n => ({ ...n, ...measure(n) }));

  // 分离：普通节点 vs 跨列节点
  const normal  = measured.filter(n => !n.colSpan || n.colSpan <= 1);
  const spanning = measured.filter(n => n.colSpan && n.colSpan > 1);

  // 收集每列最大宽度、每行最大高度（只用普通节点算列宽）
  const colWidths  = {};  // col → max width
  const rowHeights = {};  // row → max height

  normal.forEach(n => {
    const c = n.col ?? 0;
    const r = n.row ?? 0;
    colWidths[c]  = Math.max(colWidths[c]  || 0, n.w);
    rowHeights[r] = Math.max(rowHeights[r] || 0, n.h);
  });

  // 跨列节点只贡献行高，不影响单列宽度
  spanning.forEach(n => {
    const r = n.row ?? 0;
    rowHeights[r] = Math.max(rowHeights[r] || 0, n.h);
    // 确保跨越的列都有条目（即使没有普通节点）
    for (let i = 0; i < n.colSpan; i++) {
      const c = (n.col ?? 0) + i;
      if (!(c in colWidths)) colWidths[c] = 0;
    }
  });

  // 算每列/行的起始坐标
  const cols = Object.keys(colWidths).map(Number).sort((a, b) => a - b);
  const rows = Object.keys(rowHeights).map(Number).sort((a, b) => a - b);

  const colX = {};  // col → x 起点
  const rowY = {};  // row → y 起点
  let cx = padX;
  cols.forEach(c => { colX[c] = cx; cx += colWidths[c] + colGap; });
  let cy = padY + startY;
  rows.forEach(r => { rowY[r] = cy; cy += rowHeights[r] + rowGap; });

  // colSpan 节点：未指定 w 时自动填充 span 宽度
  measured.forEach(n => {
    if (n.colSpan && n.colSpan > 1) {
      const c = n.col ?? 0;
      const origNode = nodes.find(orig => orig.id === n.id);
      if (!origNode.w) {
        const lastCol = c + n.colSpan - 1;
        const spanW = (colX[lastCol] + colWidths[lastCol]) - colX[c];
        n.w = spanW;
      }
    }
  });

  // 给每个节点算绝对坐标
  const positioned = {};
  measured.forEach(n => {
    const c = n.col ?? 0;
    const r = n.row ?? 0;

    let x;
    if (n.colSpan && n.colSpan > 1) {
      // 跨列节点：居中于跨越范围
      const spanStart = colX[c];
      const lastCol = c + n.colSpan - 1;
      const spanEnd = colX[lastCol] + colWidths[lastCol];
      x = spanStart + (spanEnd - spanStart - n.w) / 2;
    } else {
      // 普通节点：在格子内居中
      x = colX[c] + (colWidths[c] - n.w) / 2;
    }

    positioned[n.id] = {
      ...n,
      x,
      y: rowY[r] + (rowHeights[r] - n.h) / 2,
    };
  });

  return {
    positioned,
    totalW: cx - colGap + padX,
    totalH: cy - rowGap + padY,
    colX, rowY, colWidths, rowHeights,
  };
}

// ── timePlace: 时间轴布局（gantt/timeline） ──

/**
 * 将节点按时间范围定位到画布上。
 * 每个节点需要 { id, start, end, row, label, type, ... }
 * start/end 是日期字符串（如 '2026-03-01'）或时间戳。
 * row 是行索引（0-based），决定 y 位置。
 * type='milestone' 的节点不按时间跨度算宽度，用 measure() 的宽度。
 *
 * @param {Array} nodes
 * @param {Object} opts — { pxPerDay, rowHeight, rowGap, padX, padY, startY, timeStart, timeEnd }
 * @returns {{ positioned, totalW, totalH }}
 */
function timePlace(nodes, opts = {}) {
  const pxPerDay = opts.pxPerDay || 4;
  const pxPerMs = pxPerDay / 86400000;
  const rowH = opts.rowHeight || 36;
  const rowGap = opts.rowGap || 8;
  const subRowGap = opts.subRowGap || null;  // 子任务行间距（null = 不区分，全用 rowGap）
  const groupGap = opts.groupGap || 0;       // 组间额外间距
  const groupGapRows = opts.groupGapRows || []; // 组边界行号（这些行前面加额外间距）
  const labelWidth = opts.labelWidth || 0; // 左侧行标签留白
  const padX = opts.padX || 60;
  const padY = opts.padY || 80;
  const startY = opts.startY || 0;
  const milestoneSize = opts.milestoneSize || 18; // 里程碑菱形大小
  const barPad = opts.barPad || 0; // bar 距列虚线的内缩（每侧）

  // 自动推导时间范围
  let t0, t1;
  if (opts.timeStart) {
    t0 = new Date(opts.timeStart).getTime();
  } else {
    const starts = nodes.filter(n => n.start).map(n => new Date(n.start).getTime());
    t0 = starts.length > 0 ? Math.min(...starts) : 0;
  }
  if (opts.timeEnd) {
    t1 = new Date(opts.timeEnd).getTime();
  } else {
    const ends = nodes.filter(n => n.end).map(n => new Date(n.end).getTime());
    t1 = ends.length > 0 ? Math.max(...ends) : t0 + 86400000 * 30;
  }

  // 加左右 padding：左 2%，右 10%（右侧需要足够空间给最后一个 bar + 文字 + milestone 标签）
  const timePadL = (t1 - t0) * 0.02;
  const timePadR = (t1 - t0) * 0.10;
  const timeMin = t0 - timePadL;
  const timeMax = t1 + timePadR;

  // 时间区域起始 X = padX + labelWidth
  const timeAreaLeft = padX + labelWidth;

  const positioned = {};
  let maxX = 0, maxY = 0;
  const maxRow = Math.max(0, ...nodes.map(n => n.row ?? 0));

  // ── 可变行高：自动检测子任务行 ──
  // 规则：间距取决于上一行类型（replica 模式）
  //   上一行是主任务 → mainRowSpacing (rowH + rowGap)
  //   上一行是子任务 → subRowSpacing (subH + subRowGap)
  const mainRowSpacing = rowH + rowGap;
  const groupGapSet = new Set(groupGapRows);
  let rowYMap = null;

  // 始终计算 subtaskRows/subH（_rowH 需要，不只在 subRowGap 模式下用）
  const _rowNodes = {};
  nodes.forEach(n => {
    const r = n.row ?? 0;
    if (!_rowNodes[r]) _rowNodes[r] = [];
    _rowNodes[r].push(n);
  });
  const subtaskRows = new Set();
  for (const [r, rns] of Object.entries(_rowNodes)) {
    if (rns.every(n => n._isSubtask)) subtaskRows.add(Number(r));
  }
  const subH = (() => {
    for (const n of nodes) { if (n._isSubtask && n.h) return n.h; }
    return 28;
  })();

  if (subRowGap !== null) {
    const subRowSpacing = subH + subRowGap;

    // 累积计算每行 Y 偏移（相对于 padY + startY）
    rowYMap = {};
    rowYMap[0] = 0;
    for (let r = 1; r <= maxRow; r++) {
      // 间距取决于上一行类型
      const prevSpacing = subtaskRows.has(r - 1) ? subRowSpacing : mainRowSpacing;
      // 组间额外间距
      const gGap = groupGapSet.has(r) ? groupGap : 0;
      rowYMap[r] = rowYMap[r - 1] + prevSpacing + gGap;
    }
  }

  // 给每个节点测量尺寸
  const measured = nodes.map(n => ({ ...n, ...measure(n) }));

  // barWidthMode: 'time'(默认), 'text', 'max'
  const barWidthMode = opts.barWidthMode || 'time';

  // ── 同行 bar 时间碰撞检测：重叠 bar 自动拆子行 ──
  const overlapSubGap = 16; // 子行间距
  const nodeSubRow = {}; // nodeId → 子行索引 (0, 1, 2...)
  const rowSubCount = {}; // row → 该行需要多少子行
  {
    // 按 row 分组（排除 milestone）
    const rowBars = {};
    measured.forEach(n => {
      if (n.type === 'milestone') return;
      const r = n.row ?? 0;
      if (!rowBars[r]) rowBars[r] = [];
      const ms = n.start ? new Date(n.start).getTime() : timeMin;
      const me = n.end ? new Date(n.end).getTime() : ms;
      rowBars[r].push({ id: n.id, startMs: ms, endMs: me });
    });
    // 贪心区间调度：尽量复用已有 lane，重叠则新开 lane
    for (const [row, bars] of Object.entries(rowBars)) {
      bars.sort((a, b) => a.startMs - b.startMs);
      const lanes = []; // 每个 lane 的结束时间
      bars.forEach(bar => {
        let placed = false;
        for (let lane = 0; lane < lanes.length; lane++) {
          if (bar.startMs >= lanes[lane]) {
            lanes[lane] = bar.endMs;
            nodeSubRow[bar.id] = lane;
            placed = true;
            break;
          }
        }
        if (!placed) {
          nodeSubRow[bar.id] = lanes.length;
          lanes.push(bar.endMs);
        }
      });
      rowSubCount[Number(row)] = lanes.length;
    }
  }

  // ── 计算展开后的行 Y 偏移（考虑子行扩展）──
  const expandedRowYMap = {};
  {
    let accY = 0;
    for (let r = 0; r <= maxRow; r++) {
      expandedRowYMap[r] = accY;
      const subCount = rowSubCount[r] || 1;
      const effectiveH = subtaskRows.has(r) ? subH : rowH;
      const rowTotalH = subCount > 1
        ? effectiveH + (subCount - 1) * (effectiveH + overlapSubGap)
        : effectiveH;
      // 间距：使用 rowYMap 的间距逻辑，或均匀 mainRowSpacing
      const baseGap = rowGap;
      const gGap = groupGapRows.includes ? (new Set(groupGapRows).has(r + 1) ? groupGap : 0) : 0;
      accY += rowTotalH + baseGap + gGap;
    }
  }

  measured.forEach(n => {
    const ms = n.start ? new Date(n.start).getTime() : timeMin;
    const me = n.end ? new Date(n.end).getTime() : ms;

    const timeW = (me - ms) * pxPerMs;
    const x = timeAreaLeft + (ms - timeMin) * pxPerMs;
    let w, h;

    if (n.type === 'milestone') {
      // 里程碑：固定小菱形，居中于日期位置
      w = milestoneSize;
      h = milestoneSize;
    } else if (barWidthMode === 'text') {
      w = n.w;
      h = n.h || rowH;
    } else if (barWidthMode === 'max') {
      w = Math.max(timeW, n.w);
      h = n.h || rowH;
    } else {
      w = Math.max(timeW, 20);
      h = n.h || rowH;
    }

    // barPad: 非 milestone 节点内缩，不触碰列虚线
    let finalX = x;
    let finalW = w;
    if (barPad > 0 && n.type !== 'milestone') {
      finalX = x + barPad;
      finalW = Math.max(w - barPad * 2, 20);
    }

    const row = n.row ?? 0;
    // 使用展开后的行偏移（含子行扩展）或 rowYMap（复杂甘特的可变行高）
    const rowOffset = rowYMap ? rowYMap[row] : expandedRowYMap[row];
    const effectiveBarH = subtaskRows.has(row) ? subH : rowH;
    const rowTopY = padY + startY + rowOffset;
    // 子行偏移
    const subRow = nodeSubRow[n.id] || 0;
    const subRowOffset = subRow * (effectiveBarH + overlapSubGap);
    const ny = rowTopY + subRowOffset + (n.type === 'milestone' ? (effectiveBarH - h) / 2 : 0);

    positioned[n.id] = { ...n, x: finalX, y: ny, w: finalW, h, row, _rowH: effectiveBarH, _subRow: subRow };
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, ny + h);
  });

  // C4 auto-fix: milestone 标签在菱形右侧，按实际标签宽度扩展 maxX
  Object.values(positioned).forEach(n => {
    if (n.type === 'milestone' && n.label) {
      const labelRight = n.x + n.w + estimateTextWidth(n.label, n.fontSize || 12) + 20;
      maxX = Math.max(maxX, labelRight);
    }
  });

  // milestone-bar 同行碰撞检测：milestone 和 bar 右端重叠时自动右移
  const allPlaced = Object.values(positioned);
  const barsOnly = allPlaced.filter(n => n.type !== 'milestone');
  allPlaced.forEach(ms => {
    if (ms.type !== 'milestone') return;
    barsOnly.forEach(bar => {
      if ((bar.row ?? 0) !== (ms.row ?? 0)) return;
      const barRight = bar.x + bar.w;
      const overlap = barRight - ms.x;
      if (overlap > -4 && overlap < ms.w + 4) {
        ms.x = barRight + 4;  // 右移到 bar 右端 + gap
      }
    });
  });

  return {
    positioned,
    totalW: maxX + padX + 80, // 右侧额外留白避免裁剪
    totalH: maxY + padY + 30, // 底部留空给图例/备注
    meta: {
      timeMin, timeMax, pxPerMs, pxPerDay,
      timeAreaLeft, padX, padY: padY + startY,
      rowH, rowGap, maxRow, labelWidth,
      rowYMap, // 可变行高映射表（null = 均匀间距）
    },
  };
}

// ── timeGroupPlace: 甘特图 group 模式 ──

/**
 * 甘特图 group 模式布局。
 * 每个 group 是一个逻辑行，内含多个 tasks（bar）。
 * engine 自动：行高、碰撞拆子行、group 元数据（供渲染层画 label/分隔线）。
 *
 * @param {Array} groups — [{ id, label, color, tasks: [{ id, start, end, label, color }] }]
 * @param {Array} extraNodes — milestone 等不属于 group 的独立节点
 * @param {Object} opts — timePlace 同名参数
 * @returns {{ positioned, totalW, totalH, meta: { ganttGroups, timeAreaLeft, ... } }}
 */
function timeGroupPlace(groups, extraNodes, opts = {}) {
  const pxPerDay = opts.pxPerDay || 4;
  const pxPerMs = pxPerDay / 86400000;
  const rowH = opts.rowHeight || 40;
  const barH = opts.barHeight || (rowH - 6);  // bar 高度（略小于行高）
  const rowGap = opts.rowGap || 10;
  const overlapSubGap = opts.overlapSubGap || 16;
  const labelWidth = opts.labelWidth || 0;
  const padX = opts.padX || 60;
  const padY = opts.padY || 80;
  const startY = opts.startY || 0;
  const milestoneSize = opts.milestoneSize || 18;
  const barPad = opts.barPad || 0;

  // 收集所有时间点，自动推导范围
  const allDates = [];
  groups.forEach(g => {
    (g.tasks || []).forEach(t => { if (t.start) allDates.push(t.start); if (t.end) allDates.push(t.end); });
  });
  extraNodes.forEach(n => { if (n.start) allDates.push(n.start); if (n.end) allDates.push(n.end); });

  const timestamps = allDates.map(d => new Date(d).getTime());
  const t0 = opts.timeStart ? new Date(opts.timeStart).getTime() : Math.min(...timestamps);
  const t1 = opts.timeEnd ? new Date(opts.timeEnd).getTime() : Math.max(...timestamps);
  const timePadL = (t1 - t0) * 0.02;
  const timePadR = (t1 - t0) * 0.10;
  const timeMin = t0 - timePadL;
  const timeMax = t1 + timePadR;
  const timeAreaLeft = padX + labelWidth;

  const positioned = {};
  let maxX = 0, maxY = 0;
  let curY = padY + startY;

  const ganttGroups = []; // group 元数据输出

  // 时间 → X 坐标
  const xOf = (dateStr) => timeAreaLeft + (new Date(dateStr).getTime() - timeMin) * pxPerMs;

  // float label 高度常量（与 rect.js 一致：floatFs=9, y offset=floatFs+5）
  const FLOAT_LABEL_H = 16; // 9(fontSize) + 5(gap) + 2(余量)

  groups.forEach((group, gi) => {
    const tasks = group.tasks || [];

    // 碰撞检测：贪心区间调度，算每个 task 的子行
    const sortedTasks = tasks.map(t => ({
      ...t,
      _startMs: new Date(t.start).getTime(),
      _endMs: t.end ? new Date(t.end).getTime() : new Date(t.start).getTime(),
    })).sort((a, b) => a._startMs - b._startMs);

    const lanes = []; // 每个 lane 的结束时间
    const taskSubRow = {}; // taskId → subRow
    sortedTasks.forEach(t => {
      let placed = false;
      for (let lane = 0; lane < lanes.length; lane++) {
        if (t._startMs >= lanes[lane]) {
          lanes[lane] = t._endMs;
          taskSubRow[t.id] = lane;
          placed = true;
          break;
        }
      }
      if (!placed) {
        taskSubRow[t.id] = lanes.length;
        lanes.push(t._endMs);
      }
    });

    const subRowCount = Math.max(1, lanes.length);
    const groupContentH = subRowCount * barH + (subRowCount - 1) * overlapSubGap;

    // 检测 float label：多 task group 的 bar 是否有文字溢出
    // 单 task group 不需要 float label（左侧 group label 就是任务名）
    let hasFloatLabel = false;
    if (tasks.length > 1) {
      sortedTasks.forEach(t => {
        const timeW = (t._endMs - t._startMs) * pxPerMs;
        let w = Math.max(timeW, 20);
        if (barPad > 0) w = Math.max(w - barPad * 2, 20);
        const label = t.label || '';
        const availW = Math.max(w - 16, 0);
        if (estimateTextWidth(label, 7) > availW) hasFloatLabel = true;
      });
    }

    // 非首 group 且有 float label → 给上方加间距
    if (gi > 0 && hasFloatLabel) curY += FLOAT_LABEL_H;

    const groupTopY = curY;

    // 放置 tasks
    sortedTasks.forEach(t => {
      const ms = measure(t);
      const timeW = (t._endMs - t._startMs) * pxPerMs;
      let x = xOf(t.start);
      let w = Math.max(timeW, 20);
      let h = barH;

      if (barPad > 0) { x += barPad; w = Math.max(w - barPad * 2, 20); }

      const subRow = taskSubRow[t.id] || 0;
      const ny = curY + subRow * (barH + overlapSubGap);

      positioned[t.id] = {
        ...t, x, y: ny, w, h,
        _groupIdx: gi, _subRow: subRow, _rowH: barH,
        _noFloatLabel: true, // group 模式由渲染层统一处理 float label（含碰撞检测）
        type: t.type || 'rect',
      };
      maxX = Math.max(maxX, x + w);
    });

    ganttGroups.push({
      id: group.id || `g${gi}`,
      label: group.label || group.name || '',
      color: group.color,
      topY: groupTopY,
      bottomY: groupTopY + groupContentH,
      contentH: groupContentH,
    });

    curY += groupContentH + rowGap;
  });

  // 独立节点（milestone 等）
  // milestone 放到顶部（圆点行），非 milestone 节点放底部
  if (extraNodes.length > 0) {
    const nonMilestones = extraNodes.filter(n => n.type !== 'milestone');
    const milestones = extraNodes.filter(n => n.type === 'milestone');

    // milestone → 顶部（Y 由渲染层覆盖到 dotY，这里先给占位值）
    milestones.forEach(n => {
      const x = xOf(n.start);
      const w = milestoneSize, h = milestoneSize;
      positioned[n.id] = { ...n, x, y: padY, w, h, type: 'milestone', _rowH: barH, _atTop: true };
      maxX = Math.max(maxX, x + w);
    });

    // 非 milestone → 底部（原逻辑）
    if (nonMilestones.length > 0) {
      const rowY = curY;
      nonMilestones.forEach(n => {
        const x = xOf(n.start);
        const timeW = n.end ? (new Date(n.end).getTime() - new Date(n.start).getTime()) * pxPerMs : 20;
        const w = Math.max(timeW, 20), h = barH;
        positioned[n.id] = { ...n, x, y: rowY, w, h, type: n.type || 'rect', _rowH: barH };
        maxX = Math.max(maxX, x + w);
      });
      maxY = rowY + barH;
      curY = maxY + rowGap;
    }
  }

  maxY = Math.max(maxY, curY);

  // milestone 标签扩展 maxX（_atTop 模式：日期合并进标签）
  Object.values(positioned).forEach(n => {
    if (n.type === 'milestone' && n.label) {
      let labelText = n.label;
      if (n._atTop && n.start) {
        const d = new Date(n.start);
        labelText = `${d.getMonth() + 1}/${d.getDate()} ${n.label}`;
      }
      const labelRight = n.x + n.w + estimateTextWidth(labelText, n.fontSize || 12) + 20;
      maxX = Math.max(maxX, labelRight);
    }
  });

  return {
    positioned,
    totalW: maxX + padX + 80,
    totalH: maxY + padY + 30,
    nodes: Object.values(positioned),
    edges: [],
    groups: [],
    meta: {
      ganttGroups,
      timeAreaLeft,
      timeMin, timeMax, pxPerMs,
      padX, padY: padY + startY,
      labelWidth,
      barH, rowH, rowGap,
    },
  };
}

// ── barPlace: 柱状图布局（barchart） ──

/**
 * 将数据节点定位为垂直柱状图。
 * 每个节点需要 { id, value, label, ... }
 * 节点按数组顺序从左到右排列，高度正比于 value。
 *
 * @param {Array} nodes
 * @param {Object} opts — { barGap, chartHeight, padX, padY, startY, yMax, yMin, barWidth }
 * @returns {{ positioned, totalW, totalH, meta: { chartLeft, chartBottom, chartTop, yMax, yMin } }}
 */
function barPlace(nodes, opts = {}) {
  const barGap = opts.barGap || 15;
  const chartHeight = opts.chartHeight || 300;
  const padX = opts.padX || 100;
  const padY = opts.padY || 100;
  const startY = opts.startY || 0;
  const paddingRight = opts.paddingRight || 40;

  // 给每个节点测量尺寸（用于文字宽度）
  const measured = nodes.map(n => ({ ...n, ...measure(n) }));

  // 计算 Y 轴范围
  const values = measured.map(n => n.value ?? 0);
  const yMax = opts.yMax || Math.ceil(Math.max(...values) * 1.15);
  const yMin = opts.yMin || 0;

  // 计算柱子宽度（感知文字宽度，确保标签不溢出）
  const barCount = measured.length;
  const totalGap = barGap * (barCount + 1);
  const maxLabelW = Math.max(30, ...measured.map(n => estimateTextWidth(n.label || '', n.fontSize || 12) + 20));
  const minBarW = Math.max(maxLabelW, 50);
  const chartW = opts.chartWidth || (barCount * Math.max(60, minBarW) + totalGap + padX + paddingRight);
  const barAreaW = chartW - padX - paddingRight;
  const barW = opts.barWidth || Math.max(minBarW, (barAreaW - totalGap) / barCount);

  const chartLeft = padX;
  const chartTop = padY + startY;
  const chartBottom = chartTop + chartHeight;

  const positioned = {};

  measured.forEach((n, i) => {
    const value = n.value ?? 0;
    const barH = ((value - yMin) / (yMax - yMin)) * chartHeight;
    const x = chartLeft + barGap + i * (barW + barGap);
    const y = chartBottom - barH;

    positioned[n.id] = { ...n, x, y, w: barW, h: barH, _barIndex: i };
  });

  return {
    positioned,
    totalW: chartLeft + barAreaW + paddingRight,
    totalH: chartBottom + 60, // 留空间给 X 轴标签
    meta: { chartLeft, chartBottom, chartTop, chartHeight, yMax, yMin, barW, barGap },
  };
}

// ── treePlace: 树状图布局（mindmap） ──

/**
 * 水平树状布局：根节点在左，子节点向右展开。
 * 节点用 `parent` 字段声明父子关系（根节点无 parent）。
 * 连线风格：S 形曲线（在渲染器中用 curvedArrow / sCurvePoints）。
 *
 * @param {Array} nodes — [{ id, parent?, label, ... }]
 * @param {Object} opts — { levelGap, siblingGap, padX, padY, startY, rootFontSize, nodeFontSize }
 * @returns {{ positioned, totalW, totalH }}
 */
function treePlace(nodes, opts = {}) {
  const levelGap = opts.levelGap || 160;
  const siblingGap = opts.siblingGap || 10;
  const padX = opts.padX || 60;
  const padY = opts.padY || 40;
  const startY = opts.startY || 0;
  const nodeH = opts.nodeH || 36;
  const rootExtraH = opts.rootExtraH || 10;

  // 给每个节点测量尺寸
  const measured = {};
  nodes.forEach(n => {
    const m = measure(n);
    measured[n.id] = { ...n, ...m };
  });

  // 构建树结构
  const children = {}; // parentId → [childId, ...]
  let rootId = null;
  nodes.forEach(n => {
    if (!n.parent) {
      rootId = n.id;
    } else {
      if (!children[n.parent]) children[n.parent] = [];
      children[n.parent].push(n.id);
    }
  });
  if (!rootId && nodes.length > 0) rootId = nodes[0].id;

  // 递归计算子树高度
  function calcHeight(id) {
    const kids = children[id] || [];
    if (kids.length === 0) return nodeH;
    const kidsH = kids.reduce((sum, kid) => sum + calcHeight(kid) + siblingGap, -siblingGap);
    return Math.max(nodeH, kidsH);
  }

  // 递归定位
  const positioned = {};
  let maxX = 0, maxY = 0;

  function placeNode(id, x, y, availH, level) {
    const n = measured[id];
    if (!n) return;
    const isRoot = level === 0;
    const h = isRoot ? nodeH + rootExtraH : nodeH;
    const w = n.w;
    const centerY = y + availH / 2;
    const nodeY = centerY - h / 2;

    positioned[id] = { ...n, x, y: nodeY, w, h, _level: level, _centerY: centerY };
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, nodeY + h);

    const kids = children[id] || [];
    if (kids.length === 0) return;

    const kidHeights = kids.map(kid => calcHeight(kid));
    const totalKidH = kidHeights.reduce((s, kh) => s + kh + siblingGap, -siblingGap);
    let kidY = centerY - totalKidH / 2;

    kids.forEach((kid, i) => {
      const kh = kidHeights[i];
      placeNode(kid, x + w + levelGap, kidY, kh, level + 1);
      kidY += kh + siblingGap;
    });
  }

  if (rootId) {
    const treeH = calcHeight(rootId);
    placeNode(rootId, padX, padY + startY, treeH, 0);
  }

  return {
    positioned,
    totalW: maxX + padX,
    totalH: maxY + padY,
  };
}

// ── freePlace: 分区堆叠布局（profile/分类概览等） ──

/**
 * 节点按 section 分组，sections 纵向堆叠。
 * section 内部按 order 排列，横向排列自动换行。
 *
 * 节点属性：
 *   - section: string — 所属分区名
 *   - order: number — 分区内排序（可选）
 *
 * 返回的 meta 包含 sections 信息供装饰渲染用。
 */
function freePlace(nodes, opts = {}) {
  const padX = opts.padX || 60;
  const padY = opts.padY || 40;
  const startY = opts.startY || 0;
  const sectionGap = opts.sectionGap || 50;     // sections 间距
  const sectionHeaderH = opts.sectionHeaderH || 40; // section 标题高度
  const nodeGapX = opts.nodeGapX || 16;          // 节点水平间距
  const nodeGapY = opts.nodeGapY || 12;          // 节点行间距
  const maxWidth = opts.maxWidth || 900;         // 单行最大宽度（超过就换行）

  // 按 section 分组
  const sectionMap = {};
  const sectionOrder = [];
  nodes.forEach(n => {
    const sec = n.section || 'default';
    if (!sectionMap[sec]) {
      sectionMap[sec] = [];
      sectionOrder.push(sec);
    }
    sectionMap[sec].push(n);
  });

  // 每个 section 内按 order 排序
  sectionOrder.forEach(sec => {
    sectionMap[sec].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  });

  const positioned = {};
  let curY = padY + startY;
  let maxX = 0;
  const sectionMeta = []; // 供装饰渲染用

  sectionOrder.forEach(sec => {
    const sectionTopY = curY;
    curY += sectionHeaderH; // 留空给 section 标题

    // 横向排列，自动换行
    let rowX = padX;
    let rowMaxH = 0;
    let rowStartY = curY;

    sectionMap[sec].forEach(n => {
      const { w, h } = measure(n);

      // 需要换行？
      if (rowX + w > padX + maxWidth && rowX > padX) {
        curY = rowStartY + rowMaxH + nodeGapY;
        rowStartY = curY;
        rowX = padX;
        rowMaxH = 0;
      }

      positioned[n.id] = { ...n, x: rowX, y: curY, w, h, section: sec };
      maxX = Math.max(maxX, rowX + w);
      rowMaxH = Math.max(rowMaxH, h);
      rowX += w + nodeGapX;
    });

    curY = rowStartY + rowMaxH + sectionGap;

    sectionMeta.push({
      name: sec,
      topY: sectionTopY,
      contentTopY: sectionTopY + sectionHeaderH,
      bottomY: curY - sectionGap,
    });
  });

  return {
    positioned,
    totalW: Math.max(maxX + padX, padX + maxWidth),
    totalH: curY + padY,
    meta: { sections: sectionMeta, padX, sectionHeaderH },
  };
}

// ── treeCurveRoute: 树布局用 S 曲线连线（不走 A* 网格）──

function treeCurveRoute(edges, positioned) {
  // 使用 elements.js 的 sCurvePoints 算法
  // 但这里只返回路由元数据，不生成元素
  const { sCurvePoints } = require('./elements');

  return edges.map(e => {
    const fromN = positioned[e.from];
    const toN = positioned[e.to];
    if (!fromN || !toN) return { ...e, pts: [[0, 0]], x: 0, y: 0 };

    // 树布局：parent 在左，child 在右
    // from: 右侧中心, to: 左侧中心
    const startX = fromN.x + fromN.w;
    const startY = fromN._centerY || (fromN.y + fromN.h / 2);
    const endX = toN.x;
    const endY = toN._centerY || (toN.y + toN.h / 2);

    const pts = sCurvePoints(startX, startY, endX, endY, 12);

    return {
      ...e,
      id: e.id || `e_${e.from}_${e.to}`,
      x: startX,
      y: startY,
      pts,
      _curveType: 'sCurve', // 标记给渲染器
    };
  });
}

// ═══════════════════════════════════════════════════
// Step 3: ROUTE — A* 网格寻路（保证不穿过节点）
// ═══════════════════════════════════════════════════

// ── Port 与端口选择 ──

/** 获取节点某一侧的端口坐标（gap = 箭头与节点边界的间距，防止 roughness 视觉重叠） */
// getPort — 委托给 node-types 注册表（支持每个形状自定义端口位置）
function getPort(node, side, gap = 3) {
  return nodeTypes.getPort(node, side, gap);
}

/**
 * 自动选择端口方向。
 * 阈值 1.5：只有坡度 >56° 才走 top/bottom，对角线走 right/left。
 * 这样 CI/CD 横向流、fan-out/fan-in 等场景不会选错端口方向。
 */
function autoPort(from, to) {
  // colSpan 节点：对方 col 在 span 范围内 → 强制垂直端口
  if (from.colSpan && from.colSpan > 1) {
    const spanEnd = (from.col ?? 0) + from.colSpan - 1;
    const toCol = to.col ?? 0;
    if (toCol >= (from.col ?? 0) && toCol <= spanEnd) {
      const dy = (to.y + to.h / 2) - (from.y + from.h / 2);
      return dy > 0
        ? { fromSide: 'bottom', toSide: 'top' }
        : { fromSide: 'top', toSide: 'bottom' };
    }
  }
  if (to.colSpan && to.colSpan > 1) {
    const spanEnd = (to.col ?? 0) + to.colSpan - 1;
    const fromCol = from.col ?? 0;
    if (fromCol >= (to.col ?? 0) && fromCol <= spanEnd) {
      const dy = (to.y + to.h / 2) - (from.y + from.h / 2);
      return dy > 0
        ? { fromSide: 'bottom', toSide: 'top' }
        : { fromSide: 'top', toSide: 'bottom' };
    }
  }

  const fcx = from.x + from.w / 2, fcy = from.y + from.h / 2;
  const tcx = to.x + to.w / 2,     tcy = to.y + to.h / 2;
  const dx = tcx - fcx, dy = tcy - fcy;

  // 同列（|dx| 很小）→ 一定垂直
  if (Math.abs(dx) < 15) {
    return dy > 0
      ? { fromSide: 'bottom', toSide: 'top' }
      : { fromSide: 'top',    toSide: 'bottom' };
  }
  // 同行（|dy| 很小）→ 一定水平
  if (Math.abs(dy) < 15) {
    return dx > 0
      ? { fromSide: 'right', toSide: 'left' }
      : { fromSide: 'left',  toSide: 'right' };
  }
  // 只有陡坡（>56°）才走垂直端口
  if (Math.abs(dy) > Math.abs(dx) * 1.5) {
    // 垂直出发 → toSide 用水平方向（干净 L-bend）
    const fromSide = dy > 0 ? 'bottom' : 'top';
    const toSide   = dx > 0 ? 'left'   : 'right';
    return { fromSide, toSide };
  }
  // 其余（缓坡）→ 水平出发 → toSide 用垂直方向（干净 L-bend）
  // 旧逻辑：right→left，导致垂直段贴着目标左边缘
  // 新逻辑：right→top/bottom，水平段延伸到目标正上/下方再垂直入
  {
    const fromSide = dx > 0 ? 'right' : 'left';
    const toSide   = dy > 0 ? 'top'   : 'bottom';
    return { fromSide, toSide };
  }
}

// ── 端口分散 ──

/**
 * 端口选择 + 偏移分散（三阶段）
 * Phase 1: autoPort 为每条边选端口
 * Phase 2: Fan-out 检测 — 同源多目标在不同行时，按上/下分配端口
 * Phase 3: 同侧多边的偏移分散
 */
function distributePortOffsets(edges, positioned) {
  const edgePorts = [];

  // ── Phase 1: 逐边 autoPort ──
  edges.forEach((e, i) => {
    const from = positioned[e.from];
    const to   = positioned[e.to];
    if (!from || !to) { edgePorts.push(null); return; }

    // 回环边走专用路由，不参与端口分配（避免污染正常边的端口偏移）
    if (isBackEdge(from, to, e)) { edgePorts.push(null); return; }

    const ports = autoPort(from, to);
    edgePorts.push({
      fromSide: e.fromPort || ports.fromSide,
      toSide:   e.toPort   || ports.toSide,
    });
  });

  // ── Phase 2: Fan-out 智能端口分配（column-aware）──
  // 同一源节点有多条出边 → 根据目标列位置分配端口
  // 左侧目标 → left port，右侧目标 → right port，同列 → vertical
  // 避免所有边都从 bottom 出发再分叉（造成 X 交叉）
  const fromGroups = {};
  edges.forEach((e, i) => {
    if (!edgePorts[i] || e.fromPort) return;
    if (!fromGroups[e.from]) fromGroups[e.from] = [];
    fromGroups[e.from].push(i);
  });

  Object.entries(fromGroups).forEach(([nodeId, indices]) => {
    if (indices.length <= 1) return;
    const from = positioned[nodeId];
    const fromRow = from.row ?? 0;
    const fromCol = from.col ?? 0;

    // ── colSpan 节点：保持 row-based 分配（left/right 对宽节点无意义）──
    if (from.colSpan && from.colSpan > 1) {
      const hasAbove = indices.some(i => (positioned[edges[i].to]?.row ?? 0) < fromRow);
      const hasBelow = indices.some(i => (positioned[edges[i].to]?.row ?? 0) > fromRow);
      if (!hasAbove && !hasBelow) return;

      indices.forEach(idx => {
        if (edges[idx].fromPort) return;
        const to = positioned[edges[idx].to];
        if (!to) return;
        const toRow = to.row ?? 0;
        if (toRow < fromRow) {
          edgePorts[idx].fromSide = 'top';
          if (!edges[idx].toPort) edgePorts[idx].toSide = 'bottom';
        } else if (toRow > fromRow) {
          edgePorts[idx].fromSide = 'bottom';
          if (!edges[idx].toPort) edgePorts[idx].toSide = 'top';
        }
      });
      return;
    }

    // ── 普通节点：column-aware 分配 ──
    const hasLeft  = indices.some(i => (positioned[edges[i].to]?.col ?? 0) < fromCol);
    const hasRight = indices.some(i => (positioned[edges[i].to]?.col ?? 0) > fromCol);
    if (!hasLeft && !hasRight) return; // 全同列，autoPort 足够

    indices.forEach(idx => {
      if (edges[idx].fromPort) return;
      const to = positioned[edges[idx].to];
      if (!to) return;
      const toCol = to.col ?? 0;
      const toRow = to.row ?? 0;

      if (toCol < fromCol) {
        // 目标在左侧 → left port 出发
        edgePorts[idx].fromSide = 'left';
        if (!edges[idx].toPort) {
          edgePorts[idx].toSide = toRow > fromRow ? 'top'
                                : toRow < fromRow ? 'bottom'
                                : 'right'; // 同行 → 水平直线
        }
      } else if (toCol > fromCol) {
        // 目标在右侧 → right port 出发
        edgePorts[idx].fromSide = 'right';
        if (!edges[idx].toPort) {
          edgePorts[idx].toSide = toRow > fromRow ? 'top'
                                : toRow < fromRow ? 'bottom'
                                : 'left'; // 同行 → 水平直线
        }
      } else {
        // 同列 → vertical port
        if (toRow > fromRow) {
          edgePorts[idx].fromSide = 'bottom';
          if (!edges[idx].toPort) edgePorts[idx].toSide = 'top';
        } else if (toRow < fromRow) {
          edgePorts[idx].fromSide = 'top';
          if (!edges[idx].toPort) edgePorts[idx].toSide = 'bottom';
        }
      }
    });
  });

  // ── Phase 2b: Fan-in 智能端口分配（column-aware）──
  // 同一目标节点有多条入边 → 根据源节点列位置分配入口端口
  // 左侧来源 → left port 进入，右侧来源 → right port 进入
  const toGroups = {};
  edges.forEach((e, i) => {
    if (!edgePorts[i] || e.toPort) return;
    if (!toGroups[e.to]) toGroups[e.to] = [];
    toGroups[e.to].push(i);
  });

  Object.entries(toGroups).forEach(([nodeId, indices]) => {
    if (indices.length <= 1) return;
    const to = positioned[nodeId];
    const toRow = to.row ?? 0;
    const toCol = to.col ?? 0;
    const toSpanEnd = (to.colSpan && to.colSpan > 1) ? toCol + to.colSpan - 1 : toCol;

    // colSpan 目标节点：span 内的来源不参与 left/right 判断
    const hasLeft  = indices.some(i => (positioned[edges[i].from]?.col ?? 0) < toCol);
    const hasRight = indices.some(i => (positioned[edges[i].from]?.col ?? 0) > toSpanEnd);
    if (!hasLeft && !hasRight) return; // 全在 span 内或同列，不干预

    // 预计算：左侧来源是否跨行（上+下都有）
    const leftIndices = indices.filter(i => (positioned[edges[i].from]?.col ?? 0) < toCol);
    const leftHasAbove = leftIndices.some(i => (positioned[edges[i].from]?.row ?? 0) < toRow);
    const leftHasBelow = leftIndices.some(i => (positioned[edges[i].from]?.row ?? 0) > toRow);
    const leftSpreadByRow = leftHasAbove && leftHasBelow;

    const rightIndices = indices.filter(i => (positioned[edges[i].from]?.col ?? 0) > toSpanEnd);
    const rightHasAbove = rightIndices.some(i => (positioned[edges[i].from]?.row ?? 0) < toRow);
    const rightHasBelow = rightIndices.some(i => (positioned[edges[i].from]?.row ?? 0) > toRow);
    const rightSpreadByRow = rightHasAbove && rightHasBelow;

    indices.forEach(idx => {
      if (edges[idx].toPort) return;
      const from = positioned[edges[idx].from];
      if (!from) return;
      const fromCol = from.col ?? 0;
      const fromRow = from.row ?? 0;

      // colSpan 节点：来源 col 在 span 内 → 保持 autoPort 的垂直端口
      if (fromCol >= toCol && fromCol <= toSpanEnd) {
        // 不覆盖，autoPort 的 bottom/top 已经正确
        return;
      }

      if (fromCol < toCol) {
        // 左侧来源跨行（上+下都有）→ 按行分散到 top/bottom，避免全挤到 left
        if (leftSpreadByRow) {
          if (fromRow < toRow) edgePorts[idx].toSide = 'top';
          else if (fromRow > toRow) edgePorts[idx].toSide = 'bottom';
          else edgePorts[idx].toSide = 'left';
        } else {
          // 只有单侧来源（全上或全下）→ 保持 autoPort 的 toSide（已是垂直方向）
          // 不强制覆盖为 'left'
        }
      } else if (fromCol > toSpanEnd) {
        if (rightSpreadByRow) {
          if (fromRow < toRow) edgePorts[idx].toSide = 'top';
          else if (fromRow > toRow) edgePorts[idx].toSide = 'bottom';
          else edgePorts[idx].toSide = 'right';
        } else {
          // 保持 autoPort 的 toSide
        }
      } else {
        // 同列来源 → vertical port
        edgePorts[idx].toSide = fromRow < toRow ? 'top' : 'bottom';
      }
    });
  });

  // ── Phase 3: 偏移分散 ──
  const sideMap = {};
  edges.forEach((e, i) => {
    if (!edgePorts[i]) return;
    const { fromSide, toSide } = edgePorts[i];
    const fk = `${e.from}:${fromSide}`;
    const tk = `${e.to}:${toSide}`;
    if (!sideMap[fk]) sideMap[fk] = [];
    if (!sideMap[tk]) sideMap[tk] = [];
    sideMap[fk].push({ edgeIdx: i, role: 'from' });
    sideMap[tk].push({ edgeIdx: i, role: 'to' });
  });

  const offsets = edges.map(() => ({ fromOffset: 0, toOffset: 0 }));
  Object.entries(sideMap).forEach(([key, entries]) => {
    if (entries.length <= 1) return;
    const [nodeId, side] = key.split(':');
    const node = positioned[nodeId];
    const nodeCx = node.x + node.w / 2;
    const isHorizontalSide = (side === 'top' || side === 'bottom');

    if (node.colSpan && node.colSpan > 1 && isHorizontalSide) {
      // colSpan 宽节点：端口对齐目标节点中心
      entries.forEach((entry) => {
        const edge = edges[entry.edgeIdx];
        const otherNodeId = (entry.role === 'from') ? edge.to : edge.from;
        const other = positioned[otherNodeId];
        if (!other) return;
        const offset = (other.x + other.w / 2) - nodeCx;
        if (entry.role === 'from') offsets[entry.edgeIdx].fromOffset = offset;
        else                       offsets[entry.edgeIdx].toOffset   = offset;
      });
    } else {
      const span = isHorizontalSide ? node.w : node.h;
      // 获取 node type 的 portSpreadRange（如 diamond/milestone 有更窄的可用范围）
      const spreadRange = nodeTypes.getPortSpreadRange ? nodeTypes.getPortSpreadRange(node, side) : span;
      const effectiveSpan = Math.min(span, spreadRange);
      const spacing = Math.min(effectiveSpan / (entries.length + 1), effectiveSpan * 0.3);
      entries.forEach((entry, i) => {
        const offset = (i - (entries.length - 1) / 2) * spacing;
        if (entry.role === 'from') offsets[entry.edgeIdx].fromOffset = offset;
        else                       offsets[entry.edgeIdx].toOffset   = offset;
      });
    }
  });

  // ── Phase 4: N-way fork 检测 — 共享主干 + Z-bend 标记 ──
  // 当 N 条边（N≥2）从同一源的同一端口出发，目标在同一列时，
  // 清零 fromOffset 使它们从同一点出发，并标记为 fork 边以触发 Z-bend 路由。
  // N=2 时要求对称分布（一上一下），N≥3 时只要同列即可（树形扇出）。
  const forkEdges = new Set();
  Object.entries(sideMap).forEach(([key, entries]) => {
    const fromEntries = entries.filter(en => en.role === 'from');
    if (fromEntries.length < 2) return;

    const e0 = edges[fromEntries[0].edgeIdx];
    const src = positioned[e0.from];
    if (!src) return;

    // 检查所有目标是否在同一列
    const targets = fromEntries.map(en => positioned[edges[en.edgeIdx].to]).filter(Boolean);
    if (targets.length !== fromEntries.length) return;
    const tCol = targets[0].col ?? 0;
    if (!targets.every(t => (t.col ?? 0) === tCol)) return;

    const srcRow = src.row ?? 0;

    if (fromEntries.length === 2) {
      // 2-way: 要求对称（一上一下）
      const tRow0 = targets[0].row ?? 0, tRow1 = targets[1].row ?? 0;
      if (!((tRow0 < srcRow && tRow1 > srcRow) || (tRow0 > srcRow && tRow1 < srcRow))) return;
    }
    // N≥3: 同列即可，树形扇出

    for (const en of fromEntries) {
      offsets[en.edgeIdx].fromOffset = 0;
      forkEdges.add(en.edgeIdx);
    }
  });

  return { edgePorts, offsets, forkEdges };
}

// ── 回环边检测 ──

/**
 * 判断边是否是回环（需要从右侧绕行回去）
 *
 * 基于 row/col 语义判断，不依赖像素距离：
 * - 目标不在上方 → 不是回环
 * - 目标在右方（更高 col）且向上 → 正向流，不是回环
 * - 同列只上移 1 行 → 直线向上，不是回环
 * - 其他向上的边 → 回环
 * - 配置标记 backEdge: true → 强制回环
 */
function isBackEdge(from, to, edge) {
  if (edge && (edge.backEdge === true || edge.backEdgeSide)) return true;
  if (edge && edge.backEdge === false) return false;

  const fromRow = from.row ?? 0, toRow = to.row ?? 0;
  const fromCol = from.col ?? 0, toCol = to.col ?? 0;

  if (toRow >= fromRow) return false;
  if (toCol > fromCol) return false;
  if (fromCol === toCol && fromRow - toRow === 1) return false;

  return true;
}

/**
 * 自动选择 back-edge 绕行侧（left 或 right）
 * 策略：统计 from→to 行范围内，目标列左右两侧的障碍节点数，选障碍少的一侧
 * @param {Object} from — 起点节点（positioned）
 * @param {Object} to — 终点节点（positioned）
 * @param {Object} positioned — 所有已定位节点
 * @returns {'left'|'right'}
 */
function pickBackEdgeSide(from, to, positioned) {
  const fromRow = from.row ?? 0, toRow = to.row ?? 0;
  const minRow = Math.min(fromRow, toRow), maxRow = Math.max(fromRow, toRow);
  const fromCol = from.col ?? 0, toCol = to.col ?? 0;
  const minCol = Math.min(fromCol, toCol), maxCol = Math.max(fromCol, toCol);

  // 统计路径覆盖行范围内，左侧/右侧有多少障碍节点（排除 from/to 自身）
  let leftCount = 0, rightCount = 0;
  for (const n of Object.values(positioned)) {
    const nRow = n.row ?? 0, nCol = n.col ?? 0;
    if (nRow < minRow || nRow > maxRow) continue;
    if (n.id === from.id || n.id === to.id) continue;
    if (nCol < minCol) leftCount++;
    if (nCol > maxCol) rightCount++;
  }
  return leftCount <= rightCount ? 'left' : 'right';
}

// ── A* 网格路由器 ──

const CELL = 8;           // 网格精度（px/格）
const OBSTACLE_PAD = 10;  // 节点障碍外扩（px）
const TURN_COST = 20;     // 转弯惩罚（强烈鼓励少拐弯）

// 方向：R=0 D=1 L=2 U=3 NONE=4
const MOVES = [[0, 1, 0], [1, 0, 1], [0, -1, 2], [-1, 0, 3]];

/** 二叉最小堆 */
class MinHeap {
  constructor() { this.d = []; }
  get size() { return this.d.length; }
  push(v) { this.d.push(v); this._up(this.d.length - 1); }
  pop() {
    const top = this.d[0];
    const last = this.d.pop();
    if (this.d.length > 0) { this.d[0] = last; this._down(0); }
    return top;
  }
  _up(i) {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.d[p].f <= this.d[i].f) break;
      [this.d[p], this.d[i]] = [this.d[i], this.d[p]];
      i = p;
    }
  }
  _down(i) {
    const n = this.d.length;
    while (true) {
      let s = i, l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this.d[l].f < this.d[s].f) s = l;
      if (r < n && this.d[r].f < this.d[s].f) s = r;
      if (s === i) break;
      [this.d[s], this.d[i]] = [this.d[i], this.d[s]];
      i = s;
    }
  }
}

/** 从 positioned 节点构建障碍物网格 */
function buildObstacleGrid(positioned, W, H) {
  const cols = Math.ceil(W / CELL) + 2;
  const rows = Math.ceil(H / CELL) + 2;
  const grid = Array.from({ length: rows }, () => new Uint8Array(cols));

  for (const n of Object.values(positioned)) {
    const pad = nodeTypes.getObstaclePad(n);
    const c0 = Math.floor((n.x - pad) / CELL);
    const r0 = Math.floor((n.y - pad) / CELL);
    const c1 = Math.ceil((n.x + n.w + pad) / CELL);
    const r1 = Math.ceil((n.y + n.h + pad) / CELL);
    for (let r = Math.max(0, r0); r <= Math.min(rows - 1, r1); r++)
      for (let c = Math.max(0, c0); c <= Math.min(cols - 1, c1); c++)
        grid[r][c] = 1;
  }

  return { grid, rows, cols };
}

/** 临时清除某节点的障碍格，返回恢复列表 */
function clearNodeCells(grid, node, rows, cols) {
  const cleared = [];
  const pad = nodeTypes.getObstaclePad(node);
  const c0 = Math.floor((node.x - pad) / CELL);
  const r0 = Math.floor((node.y - pad) / CELL);
  const c1 = Math.ceil((node.x + node.w + pad) / CELL);
  const r1 = Math.ceil((node.y + node.h + pad) / CELL);
  for (let r = Math.max(0, r0); r <= Math.min(rows - 1, r1); r++)
    for (let c = Math.max(0, c0); c <= Math.min(cols - 1, c1); c++)
      if (grid[r][c] === 1) { cleared.push([r, c]); grid[r][c] = 0; }
  return cleared;
}

/** 恢复已清除的格子 */
function restoreCells(grid, cleared) {
  for (const [r, c] of cleared) grid[r][c] = 1;
}

/**
 * A* 寻路：在正交网格上找最短路径（含转弯惩罚）。
 * State = (row, col, direction)，转弯惩罚确保路径拐弯少。
 * 返回像素坐标 [{x,y}] 的路径点。
 */
function astarFind(grid, rows, cols, sx, sy, ex, ey) {
  const sc = Math.max(0, Math.min(cols - 1, Math.round(sx / CELL)));
  const sr = Math.max(0, Math.min(rows - 1, Math.round(sy / CELL)));
  const ec = Math.max(0, Math.min(cols - 1, Math.round(ex / CELL)));
  const er = Math.max(0, Math.min(rows - 1, Math.round(ey / CELL)));

  if (sc === ec && sr === er) return [{ x: sx, y: sy }, { x: ex, y: ey }];

  const stateKey = (r, c, d) => (r * cols + c) * 5 + d;
  const h = (r, c) => Math.abs(r - er) + Math.abs(c - ec);

  const gScore = new Map();
  const prev = new Map();
  const heap = new MinHeap();

  const sk = stateKey(sr, sc, 4); // 4 = NONE (起始)
  gScore.set(sk, 0);
  heap.push({ r: sr, c: sc, d: 4, g: 0, f: h(sr, sc) });

  let foundKey = -1;
  let iterations = 0;
  const maxIter = rows * cols * 6;

  while (heap.size > 0 && iterations++ < maxIter) {
    const cur = heap.pop();
    const ck = stateKey(cur.r, cur.c, cur.d);
    if (cur.g > (gScore.get(ck) ?? Infinity)) continue;

    if (cur.r === er && cur.c === ec) { foundKey = ck; break; }

    for (const [dr, dc, nd] of MOVES) {
      const nr = cur.r + dr, nc = cur.c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (grid[nr][nc] === 1) continue;

      const cost = 1 + (cur.d !== 4 && cur.d !== nd ? TURN_COST : 0);
      const ng = cur.g + cost;
      const nk = stateKey(nr, nc, nd);

      if (ng < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, ng);
        prev.set(nk, ck);
        heap.push({ r: nr, c: nc, d: nd, g: ng, f: ng + h(nr, nc) });
      }
    }
  }

  if (foundKey < 0) return [{ x: sx, y: sy }, { x: ex, y: ey }]; // 回退直线

  // 回溯路径
  const raw = [];
  let k = foundKey;
  while (k !== undefined) {
    const d = k % 5;
    const ci = (k - d) / 5;
    const r = Math.floor(ci / cols), c = ci % cols;
    raw.unshift({ x: c * CELL, y: r * CELL });
    k = prev.get(k);
  }

  if (raw.length >= 2) {
    raw[0] = { x: sx, y: sy };
    raw[raw.length - 1] = { x: ex, y: ey };
  }

  // ── 正交化首尾段 ──
  // A* 网格点与精确端口坐标不对齐 → 首/尾段变斜线。
  // 策略：调整 raw[1] 和 raw[n-2]，使首/尾段与相邻段互补正交。
  // 看相邻段方向：水平 → 首/尾走垂直；垂直 → 首/尾走水平。
  if (raw.length >= 4) {
    // 首段：看 raw[1]→raw[2] 方向，让 raw[0]→raw[1] 互补
    const d12x = raw[2].x - raw[1].x;
    const d12y = raw[2].y - raw[1].y;
    if (Math.abs(d12x) > Math.abs(d12y)) {
      // 第二段水平 → 首段应垂直 → raw[1].x 对齐 start
      raw[1] = { x: sx, y: raw[1].y };
    } else {
      // 第二段垂直 → 首段应水平 → raw[1].y 对齐 start
      raw[1] = { x: raw[1].x, y: sy };
    }
    // 尾段：看 raw[n-3]→raw[n-2] 方向，让 raw[n-2]→raw[n-1] 互补
    const n = raw.length;
    const dPx = raw[n - 2].x - raw[n - 3].x;
    const dPy = raw[n - 2].y - raw[n - 3].y;
    if (Math.abs(dPx) > Math.abs(dPy)) {
      // 倒数第二段水平 → 尾段应垂直 → raw[n-2].x 对齐 end
      raw[n - 2] = { x: ex, y: raw[n - 2].y };
    } else {
      // 倒数第二段垂直 → 尾段应水平 → raw[n-2].y 对齐 end
      raw[n - 2] = { x: raw[n - 2].x, y: ey };
    }
  } else if (raw.length === 3) {
    // 只有 3 个点：start → mid → end，mid 同时是 raw[1] 和 raw[n-2]
    // 看 start→end 主方向决定中间点如何调整
    const dx = ex - sx, dy = ey - sy;
    if (Math.abs(dx) > Math.abs(dy)) {
      // 主方向水平 → mid 做拐点 (sx → mid.x 垂直, mid.x → ex 水平)
      raw[1] = { x: raw[1].x, y: sy };
    } else {
      raw[1] = { x: sx, y: raw[1].y };
    }
  }

  return snapToOrthogonal(simplifyPath(raw));
}

/** 合并同方向连续段 */
function simplifyPath(pts) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const dx1 = pts[i].x - pts[i - 1].x;
    const dy1 = pts[i].y - pts[i - 1].y;
    const dx2 = pts[i + 1].x - pts[i].x;
    const dy2 = pts[i + 1].y - pts[i].y;
    const h1 = dx1 !== 0, h2 = dx2 !== 0;
    const v1 = dy1 !== 0, v2 = dy2 !== 0;
    if (h1 !== h2 || v1 !== v2) out.push(pts[i]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * 强制首尾段正交 — 消除 A* 网格精度导致的微偏移斜线
 *
 * 策略：
 * - 首段（pts[0]→pts[1]）：pts[1] 对齐到 pts[0] 的水平或垂直方向
 * - 尾段（pts[n-2]→pts[n-1]）：pts[n-2] 对齐到 pts[n-1] 的水平或垂直方向
 * - 判断依据：哪个偏移更小就 snap 到那个方向
 */
function snapToOrthogonal(pts) {
  if (pts.length < 2) return pts;
  const result = pts.map(p => ({ ...p }));

  // 首段：snap pts[1] 到 pts[0] 的正交方向
  if (result.length >= 2) {
    const dx = Math.abs(result[1].x - result[0].x);
    const dy = Math.abs(result[1].y - result[0].y);
    if (dx > 0 && dy > 0) { // 非正交
      if (dx >= dy) result[1].y = result[0].y; // 更偏水平 → snap 到水平
      else          result[1].x = result[0].x; // 更偏垂直 → snap 到垂直
    }
  }

  // 尾段：snap pts[n-2] 到 pts[n-1] 的正交方向
  const n = result.length;
  if (n >= 2) {
    const dx = Math.abs(result[n-1].x - result[n-2].x);
    const dy = Math.abs(result[n-1].y - result[n-2].y);
    if (dx > 0 && dy > 0) { // 非正交
      if (dx >= dy) result[n-2].y = result[n-1].y;
      else          result[n-2].x = result[n-1].x;
    }
  }

  return result;
}

// ── 直线畅通检测（供直线和 L-bend 共用）──

function isLineClear(grid, rows, cols, x1, y1, x2, y2) {
  const isH = Math.abs(y2 - y1) <= CELL;
  const isV = Math.abs(x2 - x1) <= CELL;
  if (!isH && !isV) return false; // 非正交，不检查

  if (isH) {
    const r = Math.round(y1 / CELL);
    const c1 = Math.round(Math.min(x1, x2) / CELL);
    const c2 = Math.round(Math.max(x1, x2) / CELL);
    for (let c = c1; c <= c2; c++)
      if (r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] === 1) return false;
  } else {
    const c = Math.round(x1 / CELL);
    const r1 = Math.round(Math.min(y1, y2) / CELL);
    const r2 = Math.round(Math.max(y1, y2) / CELL);
    for (let r = r1; r <= r2; r++)
      if (r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] === 1) return false;
  }
  return true;
}

// ── Same-axis Z-bend 路径检测 ──
//
// 当 fromSide 和 toSide 在同一轴（都水平或都垂直）时，
// L-bend 的末段方向会和 toSide 垂直 → 箭头朝向错误。
// 用 3 段 Z-bend 保证首段和末段都在正确轴上：
//   both V: [0,0] → [0,midDy] → [dx,midDy] → [dx,dy]
//   both H: [0,0] → [midDx,0] → [midDx,dy] → [dx,dy]
//
function checkSameAxisZBend(fp, tp, dx, dy, fromSide, toSide, grid, rows, cols, from, to) {
  const fromH = fromSide === 'right' || fromSide === 'left';
  const toH   = toSide === 'right' || toSide === 'left';
  if (fromH !== toH) return null; // cross-axis, L-bend 能处理

  // 方向约束：首段方向必须和 fromSide 一致
  if (fromH) {
    if ((fromSide === 'right' && dx <= 0) || (fromSide === 'left' && dx >= 0)) return null;
  } else {
    if ((fromSide === 'bottom' && dy <= 0) || (fromSide === 'top' && dy >= 0)) return null;
  }

  const cleared1 = clearNodeCells(grid, from, rows, cols);
  const cleared2 = clearNodeCells(grid, to, rows, cols);

  let result = null;
  const fracs = [0.3, 0.4, 0.5, 0.6, 0.7, 0.2, 0.8, 0.15, 0.85, 0.1, 0.9];

  if (fromH) {
    // both horizontal: [0,0] → [midDx,0] → [midDx,dy] → [dx,dy]
    for (const f of fracs) {
      const midDx = Math.round(dx * f);
      const mx = fp.x + midDx;
      if (isLineClear(grid, rows, cols, fp.x, fp.y, mx, fp.y) &&
          isLineClear(grid, rows, cols, mx, fp.y, mx, tp.y) &&
          isLineClear(grid, rows, cols, mx, tp.y, tp.x, tp.y)) {
        result = [[0, 0], [midDx, 0], [midDx, dy], [dx, dy]];
        break;
      }
    }
  } else {
    // both vertical: [0,0] → [0,midDy] → [dx,midDy] → [dx,dy]
    for (const f of fracs) {
      const midDy = Math.round(dy * f);
      const my = fp.y + midDy;
      if (isLineClear(grid, rows, cols, fp.x, fp.y, fp.x, my) &&
          isLineClear(grid, rows, cols, fp.x, my, tp.x, my) &&
          isLineClear(grid, rows, cols, tp.x, my, tp.x, tp.y)) {
        result = [[0, 0], [0, midDy], [dx, midDy], [dx, dy]];
        break;
      }
    }
  }

  restoreCells(grid, cleared1);
  restoreCells(grid, cleared2);
  return result;
}

// ── L-bend 路径检测 ──

function checkLBend(fp, tp, dx, dy, grid, rows, cols, from, to, fromSide) {
  const cleared1 = clearNodeCells(grid, from, rows, cols);
  const cleared2 = clearNodeCells(grid, to, rows, cols);

  // 候选 A: 先水平后垂直，拐点 (tp.x, fp.y)
  const clearA = isLineClear(grid, rows, cols, fp.x, fp.y, tp.x, fp.y)
              && isLineClear(grid, rows, cols, tp.x, fp.y, tp.x, tp.y);

  // 候选 B: 先垂直后水平，拐点 (fp.x, tp.y)
  const clearB = isLineClear(grid, rows, cols, fp.x, fp.y, fp.x, tp.y)
              && isLineClear(grid, rows, cols, fp.x, tp.y, tp.x, tp.y);

  restoreCells(grid, cleared1);
  restoreCells(grid, cleared2);

  // 方向强约束：第一段方向必须与出口端口匹配
  // right 出口 → 第一段必须水平向右 → 只允许候选 A（且 dx > 0）
  // left 出口  → 第一段必须水平向左 → 只允许候选 A（且 dx < 0）
  // bottom 出口 → 第一段必须垂直向下 → 只允许候选 B（且 dy > 0）
  // top 出口   → 第一段必须垂直向上 → 只允许候选 B（且 dy < 0）
  const allowA = (fromSide === 'right' && dx > 0) || (fromSide === 'left' && dx < 0);
  const allowB = (fromSide === 'bottom' && dy > 0) || (fromSide === 'top' && dy < 0);

  if (allowA && clearA) return [[0, 0], [dx, 0], [dx, dy]];
  if (allowB && clearB) return [[0, 0], [0, dy], [dx, dy]];
  return null; // 方向不匹配或被障碍物挡 → 交给 A*
}

// ── Perpendicular Z-bend 路径检测 ──
//
// 当 fromSide 和 toSide 跨轴（如 right→top）且 L-bend 被挡时：
// 用 4-段 escape-approach 路径保证末段和 toSide 方向一致。
//
// fromSide=H: [0,0] → [nearDx,0] → [nearDx,escDy] → [dx,escDy] → [dx,dy]  (末段垂直)
// fromSide=V: [0,0] → [0,nearDy] → [escDx,nearDy] → [escDx,dy] → [dx,dy]  (末段水平)
//
function checkPerpendicularZBend(fp, tp, dx, dy, fromSide, toSide, grid, rows, cols, from, to) {
  // 只处理垂直端口组合（一个水平一个垂直）
  const fromH = fromSide === 'right' || fromSide === 'left';
  const toH   = toSide === 'right' || toSide === 'left';
  if (fromH === toH) return null; // 同轴，不是垂直组合

  const cleared1 = clearNodeCells(grid, from, rows, cols);
  const cleared2 = clearNodeCells(grid, to, rows, cols);

  let result = null;

  if (fromH) {
    // ── 4-段 escape-approach ──
    // 短水平 → 垂直到逃逸高度 → 长水平 → 垂直进入 target
    // [0,0] → [nearDx,0] → [nearDx,escDy] → [dx,escDy] → [dx,dy]
    // 末段垂直 → 箭头方向和 toSide(top/bottom) 一致
    const escDir = (toSide === 'top') ? -1 : 1;
    const escapeDistances = [15, 20, 30, 40, 60, 80, 100];
    const nearFracs = [0.05, 0.08, 0.12, 0.2, 0.3, 0.5];

    for (const nf of nearFracs) {
      const nearDx = Math.round(dx * nf);
      const nx = fp.x + nearDx;
      const seg1 = isLineClear(grid, rows, cols, fp.x, fp.y, nx, fp.y);
      if (!seg1) continue;

      for (const esc of escapeDistances) {
        const escY = tp.y + escDir * esc;
        const seg2 = isLineClear(grid, rows, cols, nx, fp.y, nx, escY);
        const seg3 = isLineClear(grid, rows, cols, nx, escY, tp.x, escY);
        const seg4 = isLineClear(grid, rows, cols, tp.x, escY, tp.x, tp.y);
        if (seg2 && seg3 && seg4) {
          const escDy = escY - fp.y;
          result = [[0, 0], [nearDx, 0], [nearDx, escDy], [dx, escDy], [dx, dy]];
          break;
        }
      }
      if (result) break;
    }
  } else {
    // fromSide=top/bottom → 先垂直，中间水平，末段水平进入 target
    // [0,0] → [0,nearDy] → [escDx,nearDy] → [escDx,dy] → [dx,dy]
    // 末段水平 → 箭头方向和 toSide(left/right) 一致
    const escDir = (toSide === 'right') ? 1 : -1;
    const escapeDistances = [15, 20, 30, 40, 60, 80, 100];
    const nearFracs = [0.05, 0.08, 0.12, 0.2, 0.3, 0.5];

    for (const nf of nearFracs) {
      const nearDy = Math.round(dy * nf);
      const ny = fp.y + nearDy;
      const seg1 = isLineClear(grid, rows, cols, fp.x, fp.y, fp.x, ny);
      if (!seg1) continue;

      for (const esc of escapeDistances) {
        const escX = tp.x + escDir * esc;
        const seg2 = isLineClear(grid, rows, cols, fp.x, ny, escX, ny);
        const seg3 = isLineClear(grid, rows, cols, escX, ny, escX, tp.y);
        const seg4 = isLineClear(grid, rows, cols, escX, tp.y, tp.x, tp.y);
        if (seg2 && seg3 && seg4) {
          const escDx = escX - fp.x;
          result = [[0, 0], [0, nearDy], [escDx, nearDy], [escDx, dy], [dx, dy]];
          break;
        }
      }
      if (result) break;
    }
  }

  restoreCells(grid, cleared1);
  restoreCells(grid, cleared2);
  return result;
}

// ── 标签定位（规则驱动）──

function placeLabelByRule(edge, fromNode, fp, pts, fromSide) {
  const fontSize = edge.labelFontSize || 10;

  // 规则 1: 菱形出口 — 标签贴在出口端口旁
  if (fromNode.type === 'diamond') {
    switch (fromSide) {
      case 'bottom': return { lx: fp.x + 8,  ly: fp.y + 4 };
      case 'right':  return { lx: fp.x + 4,  ly: fp.y - fontSize - 4 };
      case 'left':   return { lx: fp.x - 30, ly: fp.y - fontSize - 4 };
      case 'top':    return { lx: fp.x + 8,  ly: fp.y - fontSize - 8 };
    }
  }

  if (!pts || pts.length < 2) return { lx: fp.x + 8, ly: fp.y - fontSize - 4 };

  // 规则 2: 找第一个 ≥40px 的段，放在 30% 处
  for (let i = 1; i < pts.length; i++) {
    const sdx = pts[i][0] - pts[i - 1][0];
    const sdy = pts[i][1] - pts[i - 1][1];
    const len = Math.sqrt(sdx * sdx + sdy * sdy);
    if (len >= 40) {
      const px = fp.x + pts[i - 1][0] + sdx * 0.3;
      const py = fp.y + pts[i - 1][1] + sdy * 0.3;
      const isVert = Math.abs(sdy) > Math.abs(sdx);
      if (isVert) return { lx: px + 10, ly: py - fontSize / 2 };
      return { lx: px + 4, ly: py - fontSize - 8 };
    }
  }

  // 规则 3: fallback — 最长段中点
  let maxLen = 0, maxIdx = 0;
  for (let i = 1; i < pts.length; i++) {
    const sdx = pts[i][0] - pts[i - 1][0];
    const sdy = pts[i][1] - pts[i - 1][1];
    const len = Math.sqrt(sdx * sdx + sdy * sdy);
    if (len > maxLen) { maxLen = len; maxIdx = i - 1; }
  }
  const sdx = pts[maxIdx + 1][0] - pts[maxIdx][0];
  const sdy = pts[maxIdx + 1][1] - pts[maxIdx][1];
  const px = fp.x + pts[maxIdx][0] + sdx * 0.5;
  const py = fp.y + pts[maxIdx][1] + sdy * 0.5;
  const isVert = Math.abs(sdy) > Math.abs(sdx);
  if (isVert) return { lx: px + 10, ly: py - fontSize / 2 };
  return { lx: px + 4, ly: py - fontSize - 8 };
}

// ── route() 主函数 ──

/**
 * 路由所有边（A* 寻路版）
 * @param {Array} edges — [{ from, to, fromPort?, toPort?, label?, ... }]
 * @param {Object} positioned — place() 的输出
 * @param {Array} groups — 已计算 bounds 的 groups（用于 back-edge 绕行）
 * @returns {Array} — 每条边补上 x, y, pts, lx, ly
 */
function route(edges, positioned, groups = []) {
  const { edgePorts, offsets, forkEdges } = distributePortOffsets(edges, positioned);
  const forkOverrides = new Map(); // fork S-curve 覆盖：index → { x, y, pts, _curveType }

  // 计算画布尺寸（从所有节点范围 + padding 推导）
  let maxX = 0, maxY = 0;
  for (const n of Object.values(positioned)) {
    maxX = Math.max(maxX, n.x + n.w);
    maxY = Math.max(maxY, n.y + n.h);
  }
  const canvasW = maxX + 200;
  const canvasH = maxY + 200;

  // 构建障碍网格（所有边共用，路由时临时清除 source/target）
  const { grid, rows, cols } = buildObstacleGrid(positioned, canvasW, canvasH);

  let backEdgeIndex = 0;

  return edges.map((e, i) => {
    const from = positioned[e.from];
    const to   = positioned[e.to];
    if (!from || !to) return e;

    // ─── 回环边优先（在 edgePorts null check 之前，因为 back-edge 不参与端口分配） ───
    if (isBackEdge(from, to, e)) {
      const fromCol = from.col ?? 0, toCol = to.col ?? 0;
      // C3 auto-fix: 未指定 backEdgeSide 时，自动分析障碍选最优侧
      const backSide = e.backEdgeSide || pickBackEdgeSide(from, to, positioned);

      // 计算路径覆盖的行范围（用于 node-aware 边界）
      const fromRow = from.row ?? 0, toRow = to.row ?? 0;
      const minRow = Math.min(fromRow, toRow), maxRow = Math.max(fromRow, toRow);

      if (backSide === 'left') {
        const fp = getPort(from, 'left');
        const tp = getPort(to, 'left');
        const loopMargin = 30 + backEdgeIndex * 20;
        backEdgeIndex++;
        // node-aware 边界：扫描路径行范围内所有节点 + groups 的最左边
        let minLeft = Math.min(from.x, to.x);
        groups.forEach(g => {
          if (g.x !== undefined) minLeft = Math.min(minLeft, g.x);
        });
        for (const n of Object.values(positioned)) {
          const nRow = n.row ?? 0;
          if (nRow >= minRow && nRow <= maxRow) {
            minLeft = Math.min(minLeft, n.x);
          }
        }
        const loopDx = minLeft - loopMargin - fp.x;
        const dy = tp.y - fp.y, dx = tp.x - fp.x;

        // 检测出发水平段是否有同行障碍节点（会被穿过）
        const loopAbsX = fp.x + loopDx;
        let hasDepartObstacle = false;
        for (const n of Object.values(positioned)) {
          if (n.id === from.id || n.id === to.id) continue;
          const nRow = n.row ?? 0;
          if (nRow === fromRow && n.x + n.w > loopAbsX && n.x < fp.x) {
            hasDepartObstacle = true; break;
          }
        }
        // 检测到达水平段是否有同行障碍节点
        let hasArriveObstacle = false;
        for (const n of Object.values(positioned)) {
          if (n.id === from.id || n.id === to.id) continue;
          const nRow = n.row ?? 0;
          if (nRow === toRow && n.x + n.w > loopAbsX && n.x < tp.x) {
            hasArriveObstacle = true; break;
          }
        }

        let pts;
        const escapeGap = 15;
        if (hasDepartObstacle && hasArriveObstacle) {
          // 出发和到达都有障碍：两端都垂直逃逸
          const departEsc = -(from.h / 2 + escapeGap);
          const arriveEsc = to.y - (to.h / 2 + escapeGap) - (fp.y + dy); // 到达端向上逃逸
          pts = [[0, 0], [0, departEsc], [loopDx, departEsc], [loopDx, dy + arriveEsc], [dx, dy + arriveEsc], [dx, dy]];
        } else if (hasDepartObstacle) {
          // 只有出发端有障碍：先向上逃逸再走水平
          const departEsc = -(from.h / 2 + escapeGap);
          pts = [[0, 0], [0, departEsc], [loopDx, departEsc], [loopDx, dy], [dx, dy]];
        } else if (hasArriveObstacle) {
          // 只有到达端有障碍：到达前先向上逃逸
          const arriveEsc = -(to.h / 2 + escapeGap);
          pts = [[0, 0], [loopDx, 0], [loopDx, dy + arriveEsc], [dx, dy + arriveEsc], [dx, dy]];
        } else {
          pts = [[0, 0], [loopDx, 0], [loopDx, dy], [dx, dy]];
        }

        let lx, ly;
        if (e.label) { lx = fp.x + loopDx - 8 - (e.label.length * (e.labelFontSize || 10) * 0.6); ly = fp.y + dy / 2 - (e.labelFontSize || 10) / 2; }
        return { ...e, x: fp.x, y: fp.y, pts, ...(e.label ? { lx, ly } : {}) };
      } else {
        const fp = getPort(from, 'right');
        const tp = getPort(to, 'right');
        const loopMargin = 30 + backEdgeIndex * 20;
        backEdgeIndex++;
        // node-aware 边界：扫描路径行范围内所有节点 + groups 的最右边
        let maxRight = Math.max(from.x + from.w, to.x + to.w);
        groups.forEach(g => {
          if (g.x !== undefined && g.w !== undefined)
            maxRight = Math.max(maxRight, g.x + g.w);
        });
        for (const n of Object.values(positioned)) {
          const nRow = n.row ?? 0;
          if (nRow >= minRow && nRow <= maxRow) {
            maxRight = Math.max(maxRight, n.x + n.w);
          }
        }
        const loopDx = maxRight + loopMargin - fp.x;
        const dy = tp.y - fp.y, dx = tp.x - fp.x;

        // 检测出发水平段是否有同行障碍节点
        const loopAbsX = fp.x + loopDx;
        let hasDepartObstacle = false;
        for (const n of Object.values(positioned)) {
          if (n.id === from.id || n.id === to.id) continue;
          const nRow = n.row ?? 0;
          if (nRow === fromRow && n.x < loopAbsX && n.x + n.w > fp.x + from.w) {
            hasDepartObstacle = true; break;
          }
        }
        // 检测到达水平段是否有同行障碍节点
        let hasArriveObstacle = false;
        for (const n of Object.values(positioned)) {
          if (n.id === from.id || n.id === to.id) continue;
          const nRow = n.row ?? 0;
          if (nRow === toRow && n.x < loopAbsX && n.x + n.w > tp.x + to.w) {
            hasArriveObstacle = true; break;
          }
        }

        let pts;
        const escapeGap = 15;
        if (hasDepartObstacle && hasArriveObstacle) {
          const departEsc = -(from.h / 2 + escapeGap);
          const arriveEsc = -(to.h / 2 + escapeGap);
          pts = [[0, 0], [0, departEsc], [loopDx, departEsc], [loopDx, dy + arriveEsc], [dx, dy + arriveEsc], [dx, dy]];
        } else if (hasDepartObstacle) {
          const departEsc = -(from.h / 2 + escapeGap);
          pts = [[0, 0], [0, departEsc], [loopDx, departEsc], [loopDx, dy], [dx, dy]];
        } else if (hasArriveObstacle) {
          const arriveEsc = -(to.h / 2 + escapeGap);
          pts = [[0, 0], [loopDx, 0], [loopDx, dy + arriveEsc], [dx, dy + arriveEsc], [dx, dy]];
        } else {
          pts = [[0, 0], [loopDx, 0], [loopDx, dy], [dx, dy]];
        }

        let lx, ly;
        if (e.label) { lx = fp.x + loopDx + 8; ly = fp.y + dy / 2 - (e.labelFontSize || 10) / 2; }
        return { ...e, x: fp.x, y: fp.y, pts, ...(e.label ? { lx, ly } : {}) };
      }
    }

    if (!edgePorts[i]) return e;

    // ─── Waypoints：手动路由（跳过所有自动路由） ───
    if (e.waypoints && e.waypoints.length > 0) {
      const { fromSide, toSide } = edgePorts[i];
      const { fromOffset, toOffset } = offsets[i];
      const fp = getPort(from, fromSide);
      const tp = getPort(to, toSide);
      if (fromSide === 'top' || fromSide === 'bottom') fp.x += fromOffset;
      else fp.y += fromOffset;
      if (toSide === 'top' || toSide === 'bottom') tp.x += toOffset;
      else tp.y += toOffset;
      const dx = tp.x - fp.x, dy = tp.y - fp.y;
      const pts = [[0, 0], ...e.waypoints.map(w => [w[0], w[1]]), [dx, dy]];
      let lx, ly;
      if (e.label) {
        const pos = placeLabelByRule(e, from, fp, pts, fromSide);
        lx = pos.lx; ly = pos.ly;
      }
      return { ...e, x: fp.x, y: fp.y, pts, ...(e.label ? { lx, ly } : {}) };
    }

    // ─── 正常边 ───
    const { fromSide, toSide } = edgePorts[i];
    const { fromOffset, toOffset } = offsets[i];
    const fp = getPort(from, fromSide);
    const tp = getPort(to, toSide);

    // 应用端口分散偏移
    if (fromSide === 'top' || fromSide === 'bottom') fp.x += fromOffset;
    else fp.y += fromOffset;
    if (toSide === 'top' || toSide === 'bottom') tp.x += toOffset;
    else tp.y += toOffset;

    const dx = tp.x - fp.x, dy = tp.y - fp.y;

    // ─── 直线快捷路径：对齐时跳过 A*，snap 到完美水平/垂直 ───
    let pts = null;
    const nearH = Math.abs(dy) <= CELL * 2; // 近乎水平
    const nearV = Math.abs(dx) <= CELL * 2; // 近乎垂直
    if ((nearH || nearV) && !forkEdges.has(i)) {
      const cleared1 = clearNodeCells(grid, from, rows, cols);
      const cleared2 = clearNodeCells(grid, to, rows, cols);
      let clear = true;
      if (nearH) {
        const r = Math.round(fp.y / CELL);
        const c1 = Math.round(Math.min(fp.x, tp.x) / CELL);
        const c2 = Math.round(Math.max(fp.x, tp.x) / CELL);
        for (let c = c1; c <= c2 && clear; c++)
          if (r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] === 1) clear = false;
      } else {
        const c = Math.round(fp.x / CELL);
        const r1 = Math.round(Math.min(fp.y, tp.y) / CELL);
        const r2 = Math.round(Math.max(fp.y, tp.y) / CELL);
        for (let r = r1; r <= r2 && clear; r++)
          if (r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] === 1) clear = false;
      }
      restoreCells(grid, cleared1);
      restoreCells(grid, cleared2);
      if (clear) {
        // Snap：消除亚像素斜度，确保完美正交
        if (nearH) pts = [[0, 0], [dx, 0]];
        else       pts = [[0, 0], [0, dy]];
      }
    }

    // ─── Fork 共享主干（N-way 扇出：直连节点边缘，直角折线） ───
    if (!pts && forkEdges.has(i)) {
      // 直连节点边缘：源右侧中心 → 目标左侧中心
      const startX = from.x + from.w;
      const startY = from.y + from.h / 2;
      const endX = to.x;
      const endY = to.y + to.h / 2;
      const totalDx = endX - startX;
      const midDx = Math.round(totalDx * 0.25);
      // 直角折线：共享主干(水平) → 分叉(垂直) → 进入目标(水平)
      const forkPts = [[0, 0], [midDx, 0], [midDx, endY - startY], [totalDx, endY - startY]];
      forkOverrides.set(i, { x: startX, y: startY, pts: forkPts, _curveType: 'sCurve' });
      pts = forkPts;
    }

    // ─── Same-axis Z-bend（同轴端口：首尾段都对齐端口方向） ───
    if (!pts) {
      const saPts = checkSameAxisZBend(fp, tp, dx, dy, fromSide, toSide, grid, rows, cols, from, to);
      if (saPts) pts = saPts;
    }

    // ─── L-bend（一个直角拐弯，比 A* 轻量） ───
    if (!pts) {
      const lbPts = checkLBend(fp, tp, dx, dy, grid, rows, cols, from, to, fromSide);
      if (lbPts) pts = lbPts;
    }

    // ─── Perpendicular Z-bend（垂直端口组合：间隙中拐弯） ───
    if (!pts) {
      const pzPts = checkPerpendicularZBend(fp, tp, dx, dy, fromSide, toSide, grid, rows, cols, from, to);
      if (pzPts) pts = pzPts;
    }

    // ─── A* 寻路（直线和 L-bend 都不可行时） ───
    if (!pts) {
      const cleared1 = clearNodeCells(grid, from, rows, cols);
      const cleared2 = clearNodeCells(grid, to, rows, cols);
      const pathPts = astarFind(grid, rows, cols, fp.x, fp.y, tp.x, tp.y);
      restoreCells(grid, cleared1);
      restoreCells(grid, cleared2);
      pts = pathPts.map(p => [p.x - fp.x, p.y - fp.y]);
    }

    // ─── Label 位置（规则驱动） ───
    let lx, ly;
    if (e.label) {
      const pos = placeLabelByRule(e, from, fp, pts, fromSide);
      lx = pos.lx;
      ly = pos.ly;
    }

    const fo = forkOverrides.get(i);
    return {
      ...e,
      x: fo ? fo.x : fp.x,
      y: fo ? fo.y : fp.y,
      pts: fo ? fo.pts : pts,
      _fromSide: fromSide,
      _toSide: toSide,
      ...(fo ? { _curveType: fo._curveType } : {}),
      ...(e.label ? { lx, ly } : {}),
    };
  });
}

// ═══════════════════════════════════════════════════
// 分组自动包裹
// ═══════════════════════════════════════════════════

function computeGroupBounds(group, layoutResult, padding = 20) {
  const { colX, rowY, colWidths, rowHeights, positioned } = layoutResult;

  // grid 模式：有 colX/rowY 时用网格坐标精确计算
  if (colX && rowY && group.cols && group.rows) {
    const [colMin, colMax] = group.cols;
    const [rowMin, rowMax] = group.rows;
    const titleSpace = group.label ? 28 : 0;
    const x = (colX[colMin] || 0) - padding;
    const y = (rowY[rowMin] || 0) - padding - titleSpace;
    const right = (colX[colMax] || 0) + (colWidths[colMax] || 0) + padding;
    const bottom = (rowY[rowMax] || 0) + (rowHeights[rowMax] || 0) + padding;
    return { ...group, x, y, w: right - x, h: bottom - y };
  }

  // 通用模式：从 positioned 节点的实际坐标推算 group 边界
  if (positioned) {
    let nodes;
    if (group.nodeIds) {
      // 显式指定节点列表
      nodes = group.nodeIds.map(id => positioned[id]).filter(Boolean);
    } else if (group.rows) {
      // 按 row 范围筛选
      const [rowMin, rowMax] = group.rows;
      nodes = Object.values(positioned).filter(n => {
        const r = n.row ?? 0;
        return r >= rowMin && r <= rowMax;
      });
    } else {
      // 所有节点
      nodes = Object.values(positioned);
    }
    if (nodes.length === 0) return group;
    const titleSpace = group.label ? 28 : 0;
    const x = Math.min(...nodes.map(n => n.x)) - padding;
    const y = Math.min(...nodes.map(n => n.y)) - padding - titleSpace;
    const right = Math.max(...nodes.map(n => n.x + n.w)) + padding;
    const bottom = Math.max(...nodes.map(n => n.y + n.h)) + padding;
    return { ...group, x, y, w: right - x, h: bottom - y };
  }

  return group;
}

// ═══════════════════════════════════════════════════
// 主入口
// ═══════════════════════════════════════════════════

function layout(config) {
  const type = config.layout?.type || 'grid';
  const layoutOpts = { ...config.layout };

  // grid 策略的默认值
  if (type === 'grid') {
    layoutOpts.colGap  = layoutOpts.colGap  || 50;
    layoutOpts.rowGap  = layoutOpts.rowGap  || 40;
    layoutOpts.padX    = layoutOpts.padX    || 60;
    layoutOpts.padY    = layoutOpts.padY    || 80;
    layoutOpts.startY  = layoutOpts.startY  || 60;
  }

  // ── normalizeConfig: 引擎自适应（不改原始 config） ──

  // C1: 有 row:0 group → startY 至少 100（titleBlock ~55px + group label ~20px + gap）
  const groups = config.groups || [];
  const hasRow0Group = groups.some(g => g.rows && g.rows[0] <= 0);
  if (hasRow0Group && type === 'grid') {
    layoutOpts.startY = Math.max(layoutOpts.startY || 0, 100);
  }

  // C2: 负数 rows 钳位到 0（深拷贝 groups，不改原始 config）
  const normalizedGroups = groups.map(g => {
    if (g.rows && (g.rows[0] < 0 || g.rows[1] < 0)) {
      return { ...g, rows: [Math.max(0, g.rows[0]), Math.max(0, g.rows[1])] };
    }
    return g;
  });

  // ── 策略分派 ──
  let placeResult;
  switch (type) {
    case 'grid':    placeResult = gridPlace(config.nodes, layoutOpts); break;
    case 'time': {
      // group 模式：config.groups 里有 tasks → 展开为 flat nodes + group 元数据
      const hasGanttGroups = config.groups && config.groups.some(g => g.tasks && g.tasks.length > 0);
      if (hasGanttGroups) {
        placeResult = timeGroupPlace(config.groups, config.nodes || [], layoutOpts);
      } else {
        placeResult = timePlace(config.nodes, layoutOpts);
      }
      break;
    }
    case 'bar':     placeResult = barPlace(config.nodes, layoutOpts);  break;
    case 'tree':    placeResult = treePlace(config.nodes, layoutOpts); break;
    case 'free':    placeResult = freePlace(config.nodes, layoutOpts); break;
    default:        placeResult = gridPlace(config.nodes, layoutOpts);
  }

  const { positioned, totalW, totalH } = placeResult;

  const resolvedGroups = normalizedGroups.map(g => {
    if (g.cols || g.rows || g.nodeIds) return computeGroupBounds(g, placeResult);
    return g;
  });

  // tree 类型用 S 曲线连线，不走 A* 路由
  let routedEdges;
  if (type === 'tree') {
    routedEdges = treeCurveRoute(config.edges || [], positioned);
  } else {
    routedEdges = route(config.edges || [], positioned, resolvedGroups);
  }

  // 扩展 totalW/totalH：back-edge 循环和标签可能超出节点区域
  let finalW = totalW, finalH = totalH;
  routedEdges.forEach(e => {
    if (e.x !== undefined && e.pts) {
      e.pts.forEach(p => {
        finalW = Math.max(finalW, e.x + p[0] + 60);  // 60px 余量（标签宽度）
        finalH = Math.max(finalH, e.y + p[1] + 30);
      });
    }
    if (e.lx !== undefined) finalW = Math.max(finalW, e.lx + 60);
    if (e.ly !== undefined) finalH = Math.max(finalH, e.ly + 20);
  });

  return {
    nodes: Object.values(positioned),
    edges: routedEdges,
    groups: resolvedGroups,
    totalW: finalW,
    totalH: finalH,
    ...(placeResult.meta ? { meta: placeResult.meta } : {}),
  };
}

// ═══════════════════════════════════════════════════
// 布局验证（代码级，非视觉自查）
// ═══════════════════════════════════════════════════

/**
 * 检查布局结果中的常见问题：
 * - 标签超出画布
 * - 标签与节点重叠
 * - 标签与标签重叠
 * 返回 issues 数组，空 = 通过
 */
function validateLayout(result) {
  const issues = [];
  const { nodes, edges, totalW, totalH } = result;

  // 节点 bounding box
  const nodeBBoxes = nodes.map(n => ({
    id: n.id, x1: n.x, y1: n.y, x2: n.x + n.w, y2: n.y + n.h,
  }));

  // 标签 bounding box 辅助
  function labelBBox(e) {
    const labelW = (e.label || '').length * (e.labelFontSize || 10) * 0.6 + 8;
    const labelH = (e.labelFontSize || 10) + 4;
    return { x1: e.lx, y1: e.ly, x2: e.lx + labelW, y2: e.ly + labelH };
  }

  function overlaps(a, b) {
    return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  }

  const labelBoxes = [];

  edges.forEach(e => {
    if (e.lx === undefined || e.ly === undefined || !e.label) return;
    const lb = labelBBox(e);
    const edgeKey = `${e.from}→${e.to}`;

    // Check 1: 标签超出画布
    if (lb.x1 < -5 || lb.y1 < -5 || lb.x2 > totalW + 30 || lb.y2 > totalH + 30) {
      issues.push({ type: 'out-of-bounds', edge: edgeKey, label: e.label, pos: { lx: e.lx, ly: e.ly } });
    }

    // Check 2: 标签与节点重叠
    nodeBBoxes.forEach(nb => {
      // 跳过标签所属的 from/to 节点（标签贴在出口旁是正常的）
      if (nb.id === e.from || nb.id === e.to) return;
      if (overlaps(lb, nb)) {
        issues.push({ type: 'label-node-overlap', edge: edgeKey, label: e.label, node: nb.id });
      }
    });

    labelBoxes.push({ ...lb, edge: edgeKey, label: e.label });
  });

  // Check 3: 标签与标签重叠
  for (let i = 0; i < labelBoxes.length; i++) {
    for (let j = i + 1; j < labelBoxes.length; j++) {
      if (overlaps(labelBoxes[i], labelBoxes[j])) {
        issues.push({
          type: 'label-label-overlap',
          labels: [labelBoxes[i].label, labelBoxes[j].label],
          edges: [labelBoxes[i].edge, labelBoxes[j].edge],
        });
      }
    }
  }

  return issues;
}

// ═══════════════════════════════════════════════════
// 路由结构验证（ASCII-first 自校对）
// ═══════════════════════════════════════════════════

/**
 * 验证路由结果是否符合 spec（期望的端口方向、拐弯数、不穿 group 等）
 *
 * @param {Object} result — layout() 的输出
 * @param {Object} spec — 每条边的期望属性
 *   key = 'from→to', value = { fromSide?, toSide?, maxTurns?, noCrossGroup?, type? }
 * @returns {Array} issues — 空 = 全部通过
 */
function validateRouting(result, spec) {
  if (!spec) return [];
  const issues = [];
  const { edges, groups } = result;

  // 辅助：计算 pts 的拐弯数（方向变化次数）
  function countTurns(pts) {
    if (!pts || pts.length < 3) return 0;
    let turns = 0;
    for (let i = 2; i < pts.length; i++) {
      const dx1 = pts[i - 1][0] - pts[i - 2][0];
      const dy1 = pts[i - 1][1] - pts[i - 2][1];
      const dx2 = pts[i][0] - pts[i - 1][0];
      const dy2 = pts[i][1] - pts[i - 1][1];
      const h1 = Math.abs(dx1) > Math.abs(dy1);
      const h2 = Math.abs(dx2) > Math.abs(dy2);
      if (h1 !== h2) turns++;
    }
    return turns;
  }

  // 辅助：检查边路径是否穿过 group bbox
  function crossesGroup(edge, group) {
    if (!edge.pts || !group.x) return false;
    const gx1 = group.x, gy1 = group.y;
    const gx2 = group.x + group.w, gy2 = group.y + group.h;
    for (let i = 1; i < edge.pts.length; i++) {
      const ax = edge.x + edge.pts[i - 1][0], ay = edge.y + edge.pts[i - 1][1];
      const bx = edge.x + edge.pts[i][0], by = edge.y + edge.pts[i][1];
      // 检查线段是否穿入 group 内部（非沿边界）
      const midX = (ax + bx) / 2, midY = (ay + by) / 2;
      if (midX > gx1 + 5 && midX < gx2 - 5 && midY > gy1 + 5 && midY < gy2 - 5) {
        return true;
      }
    }
    return false;
  }

  edges.forEach(e => {
    const key = `${e.from}→${e.to}`;
    const s = spec[key];
    if (!s) return;

    // Check: fromSide
    if (s.fromSide && e._fromSide && e._fromSide !== s.fromSide) {
      issues.push(`${key}: fromSide expected '${s.fromSide}' got '${e._fromSide}'`);
    }

    // Check: toSide
    if (s.toSide && e._toSide && e._toSide !== s.toSide) {
      issues.push(`${key}: toSide expected '${s.toSide}' got '${e._toSide}'`);
    }

    // Check: maxTurns
    if (s.maxTurns !== undefined && e.pts) {
      const turns = countTurns(e.pts);
      if (turns > s.maxTurns) {
        issues.push(`${key}: turns=${turns} exceeds max=${s.maxTurns}`);
      }
    }

    // Check: noCrossGroup
    if (s.noCrossGroup) {
      const g = groups.find(g => g.id === s.noCrossGroup);
      if (g && crossesGroup(e, g)) {
        issues.push(`${key}: path crosses group '${s.noCrossGroup}'`);
      }
    }

    // Check: type
    if (s.type === 'straight' && e.pts && e.pts.length > 2) {
      issues.push(`${key}: expected straight (2 pts) got ${e.pts.length} pts`);
    }
  });

  // Check: edge-edge overlap/crossing (global)
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const ei = edges[i], ej = edges[j];
      if (!ei.pts || !ej.pts || ei.pts.length < 2 || ej.pts.length < 2) continue;
      // 简化检测：比较所有线段中点是否过近
      for (let a = 1; a < ei.pts.length; a++) {
        const ax = ei.x + (ei.pts[a - 1][0] + ei.pts[a][0]) / 2;
        const ay = ei.y + (ei.pts[a - 1][1] + ei.pts[a][1]) / 2;
        for (let b = 1; b < ej.pts.length; b++) {
          const bx = ej.x + (ej.pts[b - 1][0] + ej.pts[b][0]) / 2;
          const by = ej.y + (ej.pts[b - 1][1] + ej.pts[b][1]) / 2;
          const dist = Math.abs(ax - bx) + Math.abs(ay - by);
          if (dist < 6) {
            const ki = `${ei.from}→${ei.to}`, kj = `${ej.from}→${ej.to}`;
            // 只报告 spec 关心的边
            if (spec[ki] || spec[kj]) {
              issues.push(`edge overlap: ${ki} ↔ ${kj} (segment midpoints within 6px)`);
            }
          }
        }
      }
    }
  }

  return issues;
}

// ═══════════════════════════════════════════════════
// Config 约束验证（生成前检查，防止常见 bug）
// ═══════════════════════════════════════════════════

/**
 * 检查 config 是否违反硬约束规则。
 * 返回 issues 数组，空 = 通过。每个 issue 有 { rule, message, fix }。
 *
 * 规则定义见 docs/layout-config-guide.md "硬约束规则" 章节。
 */
function validateConfig(config) {
  const issues = [];
  const nodes = config.nodes || [];
  const edges = config.edges || [];
  const groups = config.groups || [];
  const lo = config.layout || {};

  // 构建 node ID → node 映射
  const nodeMap = {};
  nodes.forEach(n => { nodeMap[n.id] = n; });

  // C1 (startY), C2 (neg rows), C3 (backEdgeSide), C4 (milestone padX)
  // → 引擎 layout() 内部 normalizeConfig 自动处理，不再报

  // ── C5: 嵌套 group 间距（简化：检查同位置 group 标签重叠）──
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i], b = groups[j];
      if (!a.rows || !b.rows) continue;
      // 两个 group 的 rows 起始相同 → 标签位置相同 → 重叠
      if (a.rows[0] === b.rows[0] && a.cols && b.cols) {
        // 检查是否有包含关系（outer 包 inner）
        const aContainsB = a.cols[0] <= b.cols[0] && a.cols[1] >= b.cols[1] && a.rows[0] <= b.rows[0] && a.rows[1] >= b.rows[1];
        const bContainsA = b.cols[0] <= a.cols[0] && b.cols[1] >= a.cols[1] && b.rows[0] <= a.rows[0] && b.rows[1] >= a.rows[1];
        if (aContainsB || bContainsA) {
          issues.push({
            rule: 'C5', message: `group "${a.id}" 和 "${b.id}" 嵌套且起始行相同(row:${a.rows[0]}) → 标签重叠`,
            fix: `让 outer group 的起始行比 inner 小 1（如 outer rows:[${a.rows[0]-1}, ...]），或 outer group 不设 label`,
          });
        }
      }
    }
  }

  // ── C6: 同格重复（仅 grid 布局）──
  const layoutType = lo.type || 'grid';
  if (layoutType === 'grid') {
    const cellMap = {};
    nodes.forEach(n => {
      if (n.type === 'milestone') return;
      const key = `${n.col ?? 0},${n.row ?? 0}`;
      if (cellMap[key]) {
        issues.push({
          rule: 'C6', message: `节点 "${n.id}" 和 "${cellMap[key]}" 占同一格 col:${n.col} row:${n.row}`,
          fix: `移动其中一个到不同的 col 或 row`,
        });
      } else {
        cellMap[key] = n.id;
      }
    });
  }

  // ── C7: 边引用节点存在 ──
  edges.forEach(e => {
    if (!nodeMap[e.from]) {
      issues.push({ rule: 'C7', message: `边 from="${e.from}" 节点不存在`, fix: `检查拼写或添加节点` });
    }
    if (!nodeMap[e.to]) {
      issues.push({ rule: 'C7', message: `边 to="${e.to}" 节点不存在`, fix: `检查拼写或添加节点` });
    }
  });

  return issues;
}

module.exports = {
  measure, gridPlace, timePlace, barPlace,
  place: gridPlace, // 向后兼容
  route, computeGroupBounds, layout, validateLayout, validateRouting, validateConfig,
  getPort, autoPort, distributePortOffsets, isBackEdge,
};
