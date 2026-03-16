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

const fs = require('fs');
const path = require('path');
const { resetSeed, setStyle, getColor, text, rect, line, wrapExcalidraw } = require('../lib/elements');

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

// 三次贝塞尔曲线采样
function cubicBezier(t, p0, p1, p2, p3) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

// 生成 S 形曲线点（Markmap 风格）
function sCurvePoints(x0, y0, x1, y1, steps) {
  const pts = [];
  // 控制点：水平拉出 60% 距离，形成 S 形
  const cx = (x1 - x0) * 0.6;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = cubicBezier(t, x0, x0 + cx, x1 - cx, x1);
    const py = cubicBezier(t, y0, y0, y1, y1);
    pts.push([px - x0, py - y0]);
  }
  return pts;
}

// 估算文字宽度
function estimateTextWidth(str, fontSize) {
  // 中文字符约 fontSize 宽，英文约 0.6 * fontSize
  let w = 0;
  for (const ch of str) {
    w += ch.charCodeAt(0) > 127 ? fontSize : fontSize * 0.62;
  }
  return w + 24; // padding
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
    const textW = estimateTextWidth(node.text, fontSize);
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
  if (config.title) {
    const tw = config.title.length * 16;
    elements.push(text('title', 400 - tw / 2, 10, tw, 30, config.title, {
      fontSize: 24, fontFamily: 1, color: '#1e1e1e',
    }));
  }

  const treeH = calcHeight(root);
  const treeStartY = config.title ? 60 : L.startY;
  renderNode(root, L.startX, treeStartY, treeH, 0);

  return wrapExcalidraw(elements);
}

module.exports = { generateMindmap };

// ─── CLI ───
if (require.main === module) {
  const configsDir = path.join(__dirname, '..', 'configs', 'mindmap');
  const outputDir = path.join(__dirname, '..', 'output', 'excalidraw');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const arg = process.argv[2];
  let files = [];
  if (!arg) {
    if (!fs.existsSync(configsDir)) { console.log('  No mindmap configs'); process.exit(0); }
    files = fs.readdirSync(configsDir).filter(f => f.endsWith('.json')).map(f => ({ name: f.replace('.json', ''), path: path.join(configsDir, f) }));
  } else if (fs.existsSync(arg)) {
    files = [{ name: path.basename(arg, '.json'), path: arg }];
  } else if (fs.existsSync(path.join(configsDir, `${arg}.json`))) {
    files = [{ name: arg, path: path.join(configsDir, `${arg}.json`) }];
  } else { console.error(`Not found: ${arg}`); process.exit(1); }

  files.forEach(({ name, path: fp }) => {
    const config = JSON.parse(fs.readFileSync(fp, 'utf-8'));
    const result = generateMindmap(config);
    const out = path.join(outputDir, `mindmap-${name}.excalidraw`);
    fs.writeFileSync(out, JSON.stringify(result, null, 2));
    console.log(`  mindmap-${name}: ${result.elements.length} elements`);
  });
}
