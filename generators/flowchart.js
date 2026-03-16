#!/usr/bin/env node
/**
 * Excalidraw 流程图生成器
 *
 * 垂直主流程 + 水平分支，适合业务流程、决策树
 *
 * 用法:
 *   node flowchart.js                          → 渲染 configs/flowchart/ 下所有
 *   node flowchart.js wallet-deposit-flow      → 渲染指定配置
 */

const fs = require('fs');
const path = require('path');
const { resetSeed, getColor, text, rect, diamond, arrow, wrapExcalidraw } = require('../lib/elements');

const DEFAULT_LAYOUT = {
  centerX: 490,       // 主流程中心 x
  startY: 90,         // 第一个节点 y
  nodeW: 200,         // rect 宽度
  nodeH: 55,          // rect 高度
  diamondW: 220,      // diamond 宽度
  diamondH: 100,      // diamond 高度
  gapY: 35,           // 节点间箭头长度
  branchOffsetX: 250, // 分支节点水平偏移
  legendX: 720,       // 图例 x
  legendY: 100,       // 图例 y
};

function generateFlowchart(config) {
  resetSeed();
  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const elements = [];
  const nodePositions = {}; // id → { x, y, w, h, type }

  // 标题
  if (config.title) {
    const tw = config.title.length * 16;
    elements.push(text('title', L.centerX - tw / 2, 20, tw, 45, config.title, {
      fontSize: 36, fontFamily: 1, color: '#1e1e1e',
    }));
  }

  // 计算节点位置：主流程沿 centerX 垂直排列
  let curY = L.startY;
  const mainFlow = config.nodes.filter(n => !n.branch);
  const branchNodes = config.nodes.filter(n => n.branch);

  // 主流程节点
  mainFlow.forEach((node) => {
    const isDiamond = node.type === 'diamond';
    const w = isDiamond ? L.diamondW : L.nodeW;
    const h = isDiamond ? L.diamondH : L.nodeH;
    const x = L.centerX - w / 2;

    nodePositions[node.id] = { x, y: curY, w, h, type: node.type || 'rect' };
    curY += h + L.gapY;
  });

  // 分支节点
  branchNodes.forEach((node) => {
    const dir = node.branchDirection || 'left';
    const sourceEdge = config.edges.find(e => e.to === node.id);
    const sourcePos = sourceEdge ? nodePositions[sourceEdge.from] : null;
    const baseY = sourcePos ? sourcePos.y + (sourcePos.h - L.nodeH) / 2 : curY;
    const offsetX = dir === 'left' ? -L.branchOffsetX : L.branchOffsetX;
    const w = node.width || 160;
    const h = node.height || 50;
    nodePositions[node.id] = {
      x: L.centerX + offsetX - w / 2,
      y: baseY, w: h, h, type: node.type || 'rect',
    };
    // fix: w should be w not h
    nodePositions[node.id].w = w;
  });

  // 渲染节点
  config.nodes.forEach((node) => {
    const pos = nodePositions[node.id];
    if (!pos) return;
    const c = getColor(node.color);
    const nodeId = node.id;
    const textId = `${nodeId}_t`;
    const textLines = (node.text || '').split('\n').length;
    const textH = textLines * 17;

    if (pos.type === 'diamond') {
      elements.push(diamond(nodeId, pos.x, pos.y, pos.w, pos.h, { stroke: c.stroke, bg: c.bg, textId }));
      elements.push(text(textId, pos.x + pos.w / 2 - 60, pos.y + pos.h / 2 - textH / 2, 120, textH, node.text, {
        fontSize: node.fontSize || 14, color: c.stroke, containerId: nodeId,
        textAlign: 'center', verticalAlign: 'middle',
      }));
    } else {
      elements.push(rect(nodeId, pos.x, pos.y, pos.w, pos.h, { stroke: c.stroke, bg: c.bg, textId }));
      elements.push(text(textId, pos.x + 15, pos.y + pos.h / 2 - textH / 2, pos.w - 30, textH, node.text, {
        fontSize: node.fontSize || 14, color: c.stroke, containerId: nodeId,
        textAlign: 'center', verticalAlign: 'middle',
      }));
    }
  });

  // 渲染边
  config.edges.forEach((edge, ei) => {
    const from = nodePositions[edge.from];
    const to = nodePositions[edge.to];
    if (!from || !to) return;

    const edgeColor = edge.color ? getColor(edge.color).stroke : '#1e1e1e';
    const arrowId = `edge_${ei}`;

    // 判断方向
    const dir = edge.direction || 'down';
    let startX, startY, endX, endY;

    if (dir === 'down') {
      startX = from.x + from.w / 2;
      startY = from.y + from.h;
      endX = to.x + to.w / 2;
      endY = to.y;
    } else if (dir === 'left') {
      startX = from.x;
      startY = from.y + from.h / 2;
      endX = to.x + to.w;
      endY = to.y + to.h / 2;
    } else if (dir === 'right') {
      startX = from.x + from.w;
      startY = from.y + from.h / 2;
      endX = to.x;
      endY = to.y + to.h / 2;
    } else if (dir === 'up') {
      startX = from.x + from.w / 2;
      startY = from.y;
      endX = to.x + to.w / 2;
      endY = to.y + to.h;
    }

    elements.push(arrow(arrowId, startX, startY, [[0, 0], [endX - startX, endY - startY]], { stroke: edgeColor }));

    // 边标签
    if (edge.label) {
      const midX = (startX + endX) / 2;
      const midY = (startY + endY) / 2;
      const labelOffset = dir === 'down' ? { dx: 10, dy: -5 } : { dx: -15, dy: -18 };
      elements.push(text(`elbl_${ei}`, midX + labelOffset.dx, midY + labelOffset.dy, 30, 18, edge.label, {
        fontSize: 12, color: edgeColor,
      }));
    }
  });

  // 图例
  if (config.legend) {
    const legBg = rect('legend_bg', L.legendX, L.legendY, 220, config.legend.length * 27 + 40, {
      stroke: '#868e96', bg: '#f8f9fa', strokeWidth: 1, strokeStyle: 'dashed', opacity: 60,
    });
    elements.push(legBg);
    elements.push(text('legend_title', L.legendX + 20, L.legendY + 8, 80, 22, 'Legend', {
      fontSize: 14, fontFamily: 1, color: '#1e1e1e', textAlign: 'left',
    }));

    config.legend.forEach((item, i) => {
      const c = getColor(item.color);
      const iy = L.legendY + 35 + i * 27;
      if (item.shape === 'diamond') {
        elements.push(diamond(`leg_s_${i}`, L.legendX + 17, iy + 1, 26, 18, { stroke: c.stroke, bg: c.bg, strokeWidth: 1 }));
      } else {
        elements.push(rect(`leg_s_${i}`, L.legendX + 20, iy + 2, 20, 14, { stroke: c.stroke, bg: c.bg, strokeWidth: 1 }));
      }
      elements.push(text(`leg_t_${i}`, L.legendX + 50, iy, 140, 18, item.label, {
        fontSize: 12, color: '#1e1e1e', textAlign: 'left',
      }));
    });
  }

  return wrapExcalidraw(elements);
}

module.exports = { generateFlowchart };

// ─── CLI ───
if (require.main === module) {
  const configsDir = path.join(__dirname, '..', 'configs', 'flowchart');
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
    const result = generateFlowchart(config);
    const out = path.join(outputDir, `flowchart-${name}.excalidraw`);
    fs.writeFileSync(out, JSON.stringify(result, null, 2));
    console.log(`  flowchart-${name}: ${result.elements.length} elements, ${config.nodes.length} nodes, ${config.edges.length} edges`);
  });
}
