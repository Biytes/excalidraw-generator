#!/usr/bin/env node
/**
 * Excalidraw 流程图生成器
 *
 * BFS 布局：diamond 自动分叉、节点宽度自适应文本、多段折线路由
 *
 * 用法:
 *   node flowchart.js                          → 渲染 configs/flowchart/ 下所有
 *   node flowchart.js wallet-deposit-flow      → 渲染指定配置
 */

const { resetSeed, getColor, contrastText, estimateTextWidth, text, rect, diamond, arrow, wrapExcalidraw } = require('../lib/elements');
const { titleBlock } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  startY: 90,         // 第一个节点 y
  nodeH: 50,          // rect 高度
  diamondH: 90,       // diamond 高度
  minNodeW: 120,      // 最小节点宽度
  minDiamondW: 140,   // 最小 diamond 宽度
  padX: 40,           // 节点文字左右 padding
  gapY: 40,           // 行间距
  gapX: 60,           // 列间距
  fontSize: 14,       // 默认字号
  legendGap: 40,      // legend 距节点区的间距
};

function generateFlowchart(config) {
  resetSeed();
  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const elements = [];
  const nodes = config.nodes || [];
  const edges = config.edges || [];
  const nodeMap = {};
  nodes.forEach(n => { nodeMap[n.id] = n; });

  // ─── 1. 测量每个节点的尺寸 ───
  const measured = {}; // id → { w, h, label, fontSize }
  nodes.forEach(n => {
    const label = n.label || n.text || '';
    const fs = n.fontSize || L.fontSize;
    const lines = label.split('\n');
    const maxLineW = Math.max(...lines.map(l => estimateTextWidth(l, fs, 1)));
    const textH = lines.length * Math.ceil(fs * 1.25);
    const isDiamond = n.type === 'diamond' || n.shape === 'diamond';
    const w = isDiamond
      ? Math.max(maxLineW * 1.4 + L.padX, L.minDiamondW)
      : Math.max(maxLineW + L.padX, L.minNodeW);
    const h = isDiamond
      ? Math.max(textH * 1.4 + 30, L.diamondH)
      : Math.max(textH + 20, L.nodeH);
    measured[n.id] = { w: Math.round(w), h: Math.round(h), label, fontSize: fs, isDiamond };
  });

  // ─── 2. BFS 布局：分配 (row, col) ───
  // 构建邻接表
  const outEdges = {}; // fromId → [{ toId, edge }]
  const inDegree = {};
  nodes.forEach(n => { outEdges[n.id] = []; inDegree[n.id] = 0; });
  edges.forEach(e => {
    if (outEdges[e.from]) outEdges[e.from].push({ toId: e.to, edge: e });
    if (inDegree[e.to] !== undefined) inDegree[e.to]++;
  });

  // 找起始节点（入度 0，或第一个节点）
  const startId = nodes.find(n => inDegree[n.id] === 0)?.id || nodes[0]?.id;
  if (!startId) return wrapExcalidraw(elements);

  // 分支关键词（diamond 的第二条出边走右侧分支）
  const branchKeywords = ['否', '不', 'no', 'false', 'fail', 'error', '右', 'right', 'else'];
  function isBranchEdge(edge) {
    if (!edge.label) return false;
    const lower = edge.label.toLowerCase();
    return branchKeywords.some(k => lower.includes(k));
  }

  // BFS
  const grid = {}; // id → { row, col }
  const visited = new Set();
  const queue = [{ id: startId, row: 0, col: 0 }];
  visited.add(startId);
  grid[startId] = { row: 0, col: 0 };

  // 跟踪每列每行的占用情况
  const colRowUsed = {}; // `${col}_${row}` → true
  colRowUsed['0_0'] = true;

  while (queue.length > 0) {
    const { id, row, col } = queue.shift();
    const outs = outEdges[id] || [];
    const node = nodeMap[id];
    const isDiamond = measured[id]?.isDiamond;

    // 旧模式兼容：显式 branch + branchDirection
    const explicitBranches = outs.filter(o => nodeMap[o.toId]?.branch);
    const normalOuts = outs.filter(o => !nodeMap[o.toId]?.branch);

    if (isDiamond && normalOuts.length >= 2 && explicitBranches.length === 0) {
      // 自动分叉：diamond 有 2+ 条非显式分支的出边
      // 分成"主路径"和"分支路径"
      const branchOuts = normalOuts.filter(o => isBranchEdge(o.edge));
      const mainOuts = normalOuts.filter(o => !isBranchEdge(o.edge));
      // 如果没匹配到关键词，第一条为主路径，其余为分支
      const main = mainOuts.length > 0 ? mainOuts : [normalOuts[0]];
      const branches = branchOuts.length > 0 ? branchOuts : normalOuts.slice(1);

      // 主路径往下
      main.forEach(o => {
        if (visited.has(o.toId)) return;
        const nextRow = row + 1;
        grid[o.toId] = { row: nextRow, col };
        colRowUsed[`${col}_${nextRow}`] = true;
        visited.add(o.toId);
        queue.push({ id: o.toId, row: nextRow, col });
      });

      // 分支往右
      branches.forEach((o, bi) => {
        if (visited.has(o.toId)) return;
        const branchCol = col + 1 + bi;
        grid[o.toId] = { row: row, col: branchCol };
        colRowUsed[`${branchCol}_${row}`] = true;
        visited.add(o.toId);
        queue.push({ id: o.toId, row, col: branchCol });
      });
    } else {
      // 普通节点：所有出边往下排
      let nextRow = row + 1;
      normalOuts.forEach(o => {
        if (visited.has(o.toId)) return;
        // 找到一个没被占用的 row
        while (colRowUsed[`${col}_${nextRow}`]) nextRow++;
        grid[o.toId] = { row: nextRow, col };
        colRowUsed[`${col}_${nextRow}`] = true;
        visited.add(o.toId);
        queue.push({ id: o.toId, row: nextRow, col });
        nextRow++;
      });

      // 显式分支节点
      explicitBranches.forEach(o => {
        if (visited.has(o.toId)) return;
        const bNode = nodeMap[o.toId];
        const branchCol = (bNode.branchDirection === 'left') ? col - 1 : col + 1;
        grid[o.toId] = { row, col: branchCol };
        colRowUsed[`${branchCol}_${row}`] = true;
        visited.add(o.toId);
        queue.push({ id: o.toId, row, col: branchCol });
      });
    }
  }

  // 没被 BFS 到的节点放到最后
  nodes.forEach(n => {
    if (!grid[n.id]) {
      const maxRow = Math.max(0, ...Object.values(grid).map(g => g.row)) + 1;
      grid[n.id] = { row: maxRow, col: 0 };
    }
  });

  // ─── 3. 计算像素坐标 ───
  // 找每列的最大宽度、每行的最大高度
  const colMaxW = {};
  const rowMaxH = {};
  nodes.forEach(n => {
    const { row, col } = grid[n.id];
    const m = measured[n.id];
    colMaxW[col] = Math.max(colMaxW[col] || 0, m.w);
    rowMaxH[row] = Math.max(rowMaxH[row] || 0, m.h);
  });

  // 列的 x 起点
  const cols = Object.keys(colMaxW).map(Number).sort((a, b) => a - b);
  const colX = {}; // col → center x
  let totalW = 0;
  cols.forEach((c, i) => {
    colX[c] = totalW + colMaxW[c] / 2;
    totalW += colMaxW[c] + (i < cols.length - 1 ? L.gapX : 0);
  });

  // 居中：让 col 0 的 center 在合理位置
  const offsetX = 300 - (colX[0] || 0);
  cols.forEach(c => { colX[c] += offsetX; });

  // 行的 y 起点
  const rows = Object.keys(rowMaxH).map(Number).sort((a, b) => a - b);
  const rowY = {}; // row → top y
  let curY = L.startY;
  rows.forEach(r => {
    rowY[r] = curY;
    curY += rowMaxH[r] + L.gapY;
  });

  // 标题
  const titleCenterX = colX[0] || 300;
  const tb = titleBlock('fc', titleCenterX, 20, config.title, config.subtitle, { titleFontSize: 36 });
  elements.push(...tb.elements);

  // 计算每个节点的精确位置
  const nodePositions = {}; // id → { x, y, w, h, cx, cy, type }
  nodes.forEach(n => {
    const { row, col } = grid[n.id];
    const m = measured[n.id];
    const cx = colX[col];
    const cy = rowY[row] + rowMaxH[row] / 2;
    const x = cx - m.w / 2;
    const y = cy - m.h / 2;
    nodePositions[n.id] = {
      x: Math.round(x), y: Math.round(y),
      w: m.w, h: m.h,
      cx: Math.round(cx), cy: Math.round(cy),
      type: m.isDiamond ? 'diamond' : 'rect',
      row, col,
    };
  });

  // ─── 4. 渲染节点 ───
  nodes.forEach(n => {
    const pos = nodePositions[n.id];
    if (!pos) return;
    const c = getColor(n.color);
    const m = measured[n.id];
    const nodeId = n.id;
    const textId = `${nodeId}_t`;
    const lines = m.label.split('\n');
    const textH = lines.length * Math.ceil(m.fontSize * 1.25);

    const nodeBg = c.fill || c.bg;
    const nodeTextColor = contrastText(nodeBg, c.stroke);

    if (pos.type === 'diamond') {
      elements.push(diamond(nodeId, pos.x, pos.y, pos.w, pos.h, { stroke: c.stroke, bg: nodeBg, textId }));
      elements.push(text(textId, pos.x, pos.y, pos.w, pos.h, m.label, {
        fontSize: m.fontSize, color: nodeTextColor, containerId: nodeId,
        textAlign: 'center', verticalAlign: 'middle',
      }));
    } else {
      elements.push(rect(nodeId, pos.x, pos.y, pos.w, pos.h, { stroke: c.stroke, bg: nodeBg, textId }));
      elements.push(text(textId, pos.x, pos.y, pos.w, pos.h, m.label, {
        fontSize: m.fontSize, color: nodeTextColor, containerId: nodeId,
        textAlign: 'center', verticalAlign: 'middle',
      }));
    }
  });

  // ─── 5. 渲染边 ───
  edges.forEach((edge, ei) => {
    const from = nodePositions[edge.from];
    const to = nodePositions[edge.to];
    if (!from || !to) return;

    const edgeColor = edge.color ? getColor(edge.color).stroke : '#1e1e1e';
    const arrowId = `edge_${ei}`;

    // 自动判断方向
    let dir = edge.direction;
    if (!dir) {
      if (from.col === to.col) {
        dir = from.row < to.row ? 'down' : 'up';
      } else if (from.row === to.row) {
        dir = from.col < to.col ? 'right' : 'left';
      } else {
        // 跨行跨列：先判断主方向
        dir = Math.abs(to.cy - from.cy) > Math.abs(to.cx - from.cx) ? 'down' : 'right';
      }
    }

    let startX, startY, endX, endY, pts;

    if (dir === 'down') {
      startX = from.cx; startY = from.y + from.h;
      endX = to.cx; endY = to.y;
      if (Math.abs(startX - endX) < 5) {
        pts = [[0, 0], [endX - startX, endY - startY]];
      } else {
        // Z 形路由
        const midY = (startY + endY) / 2;
        pts = [[0, 0], [0, midY - startY], [endX - startX, midY - startY], [endX - startX, endY - startY]];
      }
    } else if (dir === 'up') {
      startX = from.cx; startY = from.y;
      endX = to.cx; endY = to.y + to.h;
      if (Math.abs(startX - endX) < 5) {
        pts = [[0, 0], [endX - startX, endY - startY]];
      } else {
        const midY = (startY + endY) / 2;
        pts = [[0, 0], [0, midY - startY], [endX - startX, midY - startY], [endX - startX, endY - startY]];
      }
    } else if (dir === 'right') {
      startX = from.x + from.w; startY = from.cy;
      endX = to.x; endY = to.cy;
      if (Math.abs(startY - endY) < 5) {
        pts = [[0, 0], [endX - startX, 0]];
      } else {
        // L 形路由
        pts = [[0, 0], [endX - startX, 0], [endX - startX, endY - startY]];
      }
    } else if (dir === 'left') {
      startX = from.x; startY = from.cy;
      endX = to.x + to.w; endY = to.cy;
      if (Math.abs(startY - endY) < 5) {
        pts = [[0, 0], [endX - startX, 0]];
      } else {
        pts = [[0, 0], [endX - startX, 0], [endX - startX, endY - startY]];
      }
    }

    elements.push(arrow(arrowId, startX, startY, pts, { stroke: edgeColor }));

    // 边标签
    if (edge.label) {
      const labelFs = 12;
      const lw = estimateTextWidth(edge.label, labelFs, 1);
      // 放在第一段的中点旁边
      const seg0endX = startX + pts[1][0];
      const seg0endY = startY + pts[1][1];
      const mx = (startX + seg0endX) / 2;
      const my = (startY + seg0endY) / 2;
      // 水平边：label 放上方；垂直边：label 放右侧
      const isHorizontal = Math.abs(pts[1][1]) < Math.abs(pts[1][0]);
      const dx = isHorizontal ? -lw / 2 : 8;
      const dy = isHorizontal ? -18 : -8;
      elements.push(text(`elbl_${ei}`, mx + dx, my + dy, lw + 4, 16, edge.label, {
        fontSize: labelFs, color: edgeColor,
      }));
    }
  });

  // ─── 6. 图例 ───
  if (config.legend) {
    // 放在节点区右侧
    const maxX = Math.max(...nodes.map(n => nodePositions[n.id].x + nodePositions[n.id].w));
    const legendX = maxX + L.legendGap;
    const legendY = L.startY;

    const legBg = rect('legend_bg', legendX, legendY, 220, config.legend.length * 27 + 40, {
      stroke: '#868e96', bg: '#f8f9fa', strokeWidth: 1, strokeStyle: 'dashed', opacity: 60,
    });
    elements.push(legBg);
    elements.push(text('legend_title', legendX + 20, legendY + 8, 80, 22, 'Legend', {
      fontSize: 14, fontFamily: 1, color: '#1e1e1e', textAlign: 'left',
    }));

    config.legend.forEach((item, i) => {
      const c = getColor(item.color);
      const iy = legendY + 35 + i * 27;
      if (item.shape === 'diamond') {
        elements.push(diamond(`leg_s_${i}`, legendX + 17, iy + 1, 26, 18, { stroke: c.stroke, bg: c.fill || c.bg, strokeWidth: 1 }));
      } else {
        elements.push(rect(`leg_s_${i}`, legendX + 20, iy + 2, 20, 14, { stroke: c.stroke, bg: c.fill || c.bg, strokeWidth: 1 }));
      }
      elements.push(text(`leg_t_${i}`, legendX + 50, iy, 140, 18, item.label, {
        fontSize: 12, color: '#1e1e1e', textAlign: 'left',
      }));
    });
  }

  return wrapExcalidraw(elements);
}

module.exports = { generateFlowchart };

// ─── CLI ───
if (require.main === module) {
  runGenerator('flowchart', generateFlowchart, c => `${(c.nodes || []).length} nodes, ${(c.edges || []).length} edges`);
}
