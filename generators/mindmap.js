#!/usr/bin/env node
/**
 * Excalidraw 思维导图/树状图生成器
 *
 * 水平展开的树状结构，根节点在左，向右展开
 * 连线风格参考 Markmap：贝塞尔 S 形曲线
 *
 * 用法:
 *   node mindmap.js                      → 渲染 configs/mindmap/ 下所有
 *   node mindmap.js wallet-sdk-modules   → 渲染指定配置
 */

const { resetSeed, setStyle, getColor, estimateTextWidth, cubicBezier, sCurvePoints, text, rect, line, wrapExcalidraw } = require('../lib/elements');
const { titleBlock } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  startX: 60,
  startY: 40,
  nodeW: 140,
  nodeH: 36,
  levelGap: 160,    // 层级间水平距离
  siblingGap: 10,    // 同级节点间垂直距离
  rootFontSize: 20,
  nodeFontSize: 13,
  curveSteps: 12,    // 曲线采样点数（越大越平滑）
};

// 节点宽度估算（含 padding，mindmap 专用）
function estimateNodeWidth(str, fontSize) {
  return estimateTextWidth(str, fontSize) + 24; // padding
}

function generateMindmap(config) {
  resetSeed();
  if (config.style) setStyle(config.style);
  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const elements = [];
  const root = config.root;
  let idCounter = 0;

  // 计算节点宽度（自适应文字）
  function nodeWidth(node, level) {
    if (node.width) return node.width;
    const isRoot = level === 0;
    const fontSize = isRoot ? L.rootFontSize : L.nodeFontSize;
    const minW = isRoot ? L.nodeW + 40 : L.nodeW;
    const textW = estimateNodeWidth(node.text, fontSize);
    return Math.max(minW, textW);
  }

  // 递归计算子树高度
  function calcHeight(node) {
    if (!node.children || node.children.length === 0) return L.nodeH;
    const childrenH = node.children.reduce((sum, c) => sum + calcHeight(c) + L.siblingGap, -L.siblingGap);
    return Math.max(L.nodeH, childrenH);
  }

  // 递归渲染
  function renderNode(node, x, y, availH, level) {
    const id = `n_${idCounter++}`;
    const txtId = `${id}_t`;
    const isRoot = level === 0;
    const c = getColor(node.color || (isRoot ? 'blue' : level === 1 ? 'teal' : 'gray'));

    const w = nodeWidth(node, level);
    const h = isRoot ? L.nodeH + 10 : L.nodeH;
    const fontSize = isRoot ? L.rootFontSize : L.nodeFontSize;

    const centerY = y + availH / 2;
    const nodeY = centerY - h / 2;

    elements.push(rect(id, x, nodeY, w, h, {
      stroke: c.stroke, bg: c.bg, textId: txtId,
    }));
    const textH = Math.ceil(fontSize * 1.25);
    elements.push(text(txtId, x + 8, nodeY + h / 2 - textH / 2, w - 16, textH, node.text, {
      fontSize, color: c.stroke, containerId: id,
      textAlign: 'center', verticalAlign: 'middle',
    }));

    if (node.children && node.children.length > 0) {
      const childHeights = node.children.map(c => calcHeight(c));
      const totalChildH = childHeights.reduce((s, h) => s + h + L.siblingGap, -L.siblingGap);
      let childY = centerY - totalChildH / 2;

      node.children.forEach((child, ci) => {
        const ch = childHeights[ci];
        const childCenterY = childY + ch / 2;
        const childW = nodeWidth(child, level + 1);
        const childX = x + w + L.levelGap;

        // S 形贝塞尔曲线连线
        const startX = x + w;
        const startY = centerY;
        const endX = childX;
        const endY = childCenterY;

        const curvePoints = sCurvePoints(startX, startY, endX, endY, L.curveSteps);
        elements.push(line(`l_${idCounter++}`, startX, startY, curvePoints, {
          stroke: c.stroke, strokeWidth: 1.5, roughness: 0,
        }));

        renderNode(child, childX, childY, ch, level + 1);
        childY += ch + L.siblingGap;
      });
    }
  }

  // 标题
  const tb = titleBlock('mm', 400, 10, config.title, null, { titleFontSize: 24 });
  elements.push(...tb.elements);

  const treeH = calcHeight(root);
  const treeStartY = config.title ? 60 : L.startY;
  renderNode(root, L.startX, treeStartY, treeH, 0);

  return wrapExcalidraw(elements);
}

module.exports = { generateMindmap };

// ─── CLI ───
if (require.main === module) {
  runGenerator('mindmap', generateMindmap);
}
