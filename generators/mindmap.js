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

const { resetSeed, setStyle, getColor, contrastText, estimateTextWidth, cubicBezier, sCurvePoints, text, rect, line, wrapExcalidraw } = require('../lib/elements');
const { titleBlock } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  startX: 60,
  startY: 40,
  nodeW: 140,
  nodeH: 36,
  levelGap: 160,    // 层级间水平距离
  siblingGap: 8,     // 同级节点间垂直距离（紧凑化）
  rootFontSize: 22,
  nodeFontSize: 13,
  curveSteps: 12,    // 曲线采样点数（越大越平滑）
};

// 分支颜色循环（markmap 风格：每个一级分支独立颜色）
const BRANCH_COLORS = ['blue', 'teal', 'orange', 'green', 'purple', 'red', 'yellow'];

// 节点宽度估算（含 padding，mindmap 专用，多行取最宽）
function estimateNodeWidth(str, fontSize) {
  const lines = str.split('\n');
  const maxW = Math.max(...lines.map(l => estimateTextWidth(l, fontSize)));
  return maxW + 24; // padding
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
  // branchColor: 从一级分支继承下来的颜色名（如 'blue'），子孙共享
  function renderNode(node, x, y, availH, level, branchColor) {
    const id = `n_${idCounter++}`;
    const txtId = `${id}_t`;
    const isRoot = level === 0;

    // 颜色逻辑：
    //   config 显式指定 > 分支继承色 > 默认
    //   root: 深蓝强调; level 1: 每个分支独立色; level 2+: 继承分支色（用 bgLight 变浅）
    const colorName = node.color || branchColor || (isRoot ? 'blue' : 'gray');
    const c = getColor(colorName);

    const w = nodeWidth(node, level);
    const fontSize = isRoot ? L.rootFontSize : (level === 1 ? L.nodeFontSize + 1 : L.nodeFontSize);
    // 多行文本：按 \n 计算行数，节点高度自适应
    const lines = node.text.split('\n').length;
    const baseH = isRoot ? L.nodeH + 14 : L.nodeH;
    const h = lines > 1 ? Math.max(baseH, lines * Math.ceil(fontSize * 1.25) + 16) : baseH;

    const centerY = y + availH / 2;
    const nodeY = centerY - h / 2;

    // 深层节点用 bg（淡），root 和 level 1 用 fill（中等饱和）
    const nodeBg = level >= 2 ? c.bg : (c.fill || c.bg);
    // 根节点加粗边框
    const sw = isRoot ? 2.5 : (level === 1 ? 1.5 : 1);

    elements.push(rect(id, x, nodeY, w, h, {
      stroke: c.stroke, bg: nodeBg, textId: txtId, strokeWidth: sw,
    }));
    const textH = Math.ceil(fontSize * 1.25) * lines;
    elements.push(text(txtId, x + 8, nodeY + h / 2 - textH / 2, w - 16, textH, node.text, {
      fontSize, color: contrastText(nodeBg, c.stroke), containerId: id,
      textAlign: 'center', verticalAlign: 'middle',
    }));

    if (node.children && node.children.length > 0) {
      const childHeights = node.children.map(c => calcHeight(c));
      const totalChildH = childHeights.reduce((s, h) => s + h + L.siblingGap, -L.siblingGap);
      let childY = centerY - totalChildH / 2;

      const lineStyle = config.lineStyle || 'curve';

      // elbow 模式：先收集所有子节点中心 Y，画共享竖干
      const childCenters = [];
      const childBranchColors = [];
      {
        let tmpY = childY;
        node.children.forEach((child, ci) => {
          const ch = childHeights[ci];
          childCenters.push(tmpY + ch / 2);
          childBranchColors.push(
            level === 0
              ? (child.color || BRANCH_COLORS[ci % BRANCH_COLORS.length])
              : branchColor
          );
          tmpY += ch + L.siblingGap;
        });
      }

      if (lineStyle === 'elbow' && node.children.length > 0) {
        // 竖干 X 位置：父节点右边缘 + levelGap 的 35%
        const trunkX = x + w + L.levelGap * 0.35;
        const lineWidth = level === 0 ? 2 : (level === 1 ? 1.5 : 1);
        const trunkColor = getColor(branchColor || colorName);

        // 1. 父节点 → 竖干（水平线）
        elements.push(line(`trunk_h_${idCounter++}`, x + w, centerY,
          [[0, 0], [trunkX - (x + w), 0]], {
            stroke: trunkColor.stroke, strokeWidth: lineWidth, roughness: 0,
          }));

        // 2. 竖干（垂直线，从最上到最下子节点）
        if (node.children.length > 1) {
          const topY = childCenters[0];
          const botY = childCenters[childCenters.length - 1];
          elements.push(line(`trunk_v_${idCounter++}`, trunkX, topY,
            [[0, 0], [0, botY - topY]], {
              stroke: trunkColor.stroke, strokeWidth: lineWidth, roughness: 0,
            }));
        }

        // 3. 竖干 → 每个子节点（水平线）+ 递归渲染子节点
        node.children.forEach((child, ci) => {
          const ch = childHeights[ci];
          const childCenterY = childCenters[ci];
          const childX = x + w + L.levelGap;
          const childBranchColor = childBranchColors[ci];
          const lineColor = getColor(childBranchColor || colorName);
          const childLineWidth = level === 0 ? 1.5 : 1;

          elements.push(line(`branch_${idCounter++}`, trunkX, childCenterY,
            [[0, 0], [childX - trunkX, 0]], {
              stroke: lineColor.stroke, strokeWidth: childLineWidth, roughness: 0,
            }));

          renderNode(child, childX, childY, ch, level + 1, childBranchColor);
          childY += ch + L.siblingGap;
        });
      } else {
        // curve 模式（默认）：S 形贝塞尔曲线
        node.children.forEach((child, ci) => {
          const ch = childHeights[ci];
          const childCenterY = childCenters[ci];
          const childX = x + w + L.levelGap;
          const childBranchColor = childBranchColors[ci];
          const lineColor = getColor(childBranchColor || colorName);

          const lineWidth = level === 0 ? 2 : (level === 1 ? 1.5 : 1);

          const curvePoints = sCurvePoints(x + w, centerY, childX, childCenterY, L.curveSteps);
          elements.push(line(`l_${idCounter++}`, x + w, centerY, curvePoints, {
            stroke: lineColor.stroke, strokeWidth: lineWidth, roughness: 0,
          }));

          renderNode(child, childX, childY, ch, level + 1, childBranchColor);
          childY += ch + L.siblingGap;
        });
      }
    }
  }

  // 标题
  const tb = titleBlock('mm', 400, 10, config.title, null, { titleFontSize: 24 });
  elements.push(...tb.elements);

  const treeH = calcHeight(root);
  const treeStartY = config.title ? 60 : L.startY;
  renderNode(root, L.startX, treeStartY, treeH, 0, null);

  return wrapExcalidraw(elements);
}

module.exports = { generateMindmap };

// ─── CLI ───
if (require.main === module) {
  runGenerator('mindmap', generateMindmap);
}
