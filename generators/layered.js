#!/usr/bin/env node
/**
 * Excalidraw 分层架构图生成器
 *
 * 水平分层 + 层内方块 + 层间箭头，适合系统架构、数据流
 *
 * 用法:
 *   node layered.js                        → 渲染 configs/layered/ 下所有
 *   node layered.js wallet-sdk-arch        → 渲染指定配置
 */

const fs = require('fs');
const path = require('path');
const { resetSeed, getColor, text, rect, arrow, wrapExcalidraw } = require('../lib/elements');

const DEFAULT_LAYOUT = {
  canvasWidth: 1060,
  paddingX: 60,
  startY: 120,
  layerGap: 15,          // 层间距
  itemGap: 20,           // 层内方块间距
  itemH: 55,             // 方块高度
  layerPadTop: 30,       // 层标签到方块的距离
  layerPadBot: 15,       // 方块到层底的距离
  containerPadTop: 40,   // 容器标签到子层的距离
  arrowGap: 10,          // 箭头与层的间距
};

function generateLayered(config) {
  resetSeed();
  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const elements = [];
  const innerW = L.canvasWidth - L.paddingX * 2;
  let curY = L.startY;

  // 标题
  if (config.title) {
    const tw = config.title.length * 16;
    elements.push(text('title', L.canvasWidth / 2 - tw / 2, 20, tw, 45, config.title, {
      fontSize: 36, fontFamily: 1, color: '#1e1e1e',
    }));
  }
  if (config.subtitle) {
    const sw = config.subtitle.length * 9;
    elements.push(text('subtitle', L.canvasWidth / 2 - sw / 2, 75, sw, 22, config.subtitle, {
      fontSize: 14, color: '#868e96',
    }));
  }

  // 层位置记录（用于箭头）
  const layerPositions = {}; // name → { y, h, centerX }

  // 渲染层
  config.layers.forEach((layer, li) => {
    const layerId = `layer_${li}`;

    if (layer.sublayers) {
      // 容器层（包含子层）
      const containerStartY = curY;
      const c = getColor(layer.color || 'blue');

      // 容器标签
      elements.push(text(`${layerId}_label`, L.paddingX + 15, curY + 8, 120, 28, layer.name, {
        fontSize: 18, fontFamily: 1, color: c.stroke, textAlign: 'left',
      }));

      curY += L.containerPadTop;

      // 渲染子层
      layer.sublayers.forEach((sub, si) => {
        const subId = `${layerId}_sub_${si}`;
        renderItemRow(elements, sub, subId, curY, L, innerW);
        const subH = L.itemH + L.layerPadTop + L.layerPadBot;
        layerPositions[sub.name] = { y: curY, h: subH, centerX: L.canvasWidth / 2 };
        curY += subH + 5;
      });

      curY += L.layerPadBot;
      const containerH = curY - containerStartY;

      // 容器背景（放最前面 — 但 Excalidraw 按顺序渲染，所以 unshift）
      elements.unshift(rect(`${layerId}_bg`, L.paddingX, containerStartY, innerW, containerH, {
        stroke: c.stroke, bg: c.bg, strokeWidth: 2, opacity: 30,
      }));

      layerPositions[layer.name] = { y: containerStartY, h: containerH, centerX: L.canvasWidth / 2 };
      curY += L.layerGap;
    } else {
      // 普通层
      renderItemRow(elements, layer, layerId, curY, L, innerW);
      const layerH = L.itemH + L.layerPadTop + L.layerPadBot;

      // 层背景
      if (layer.style === 'dashed') {
        elements.unshift(rect(`${layerId}_bg`, L.paddingX, curY, innerW, layerH, {
          stroke: '#868e96', bg: '#f8f9fa', strokeWidth: 1, strokeStyle: 'dashed', opacity: 40,
        }));
      }

      // 层标签
      elements.push(text(`${layerId}_label`, L.paddingX + 10, curY + 3, 55, 18, layer.name, {
        fontSize: 12, fontFamily: 1, color: '#868e96', textAlign: 'left',
      }));

      layerPositions[layer.name] = { y: curY, h: layerH, centerX: L.canvasWidth / 2 };
      curY += layerH + L.layerGap;
    }
  });

  // 层间箭头
  if (config.arrows) {
    config.arrows.forEach((a, ai) => {
      const from = layerPositions[a.from];
      const to = layerPositions[a.to];
      if (!from || !to) return;

      const fromBottom = from.y + from.h;
      const toTop = to.y;
      const dir = fromBottom < toTop ? 'down' : 'up';
      const startY = dir === 'down' ? fromBottom + L.arrowGap : from.y - L.arrowGap;
      const endY = dir === 'down' ? toTop - L.arrowGap : to.y + to.h + L.arrowGap;
      const cx = a.x || L.canvasWidth / 2;
      const edgeColor = a.color ? getColor(a.color).stroke : '#1e1e1e';

      elements.push(arrow(`arrow_${ai}`, cx, startY, [[0, 0], [0, endY - startY]], { stroke: edgeColor }));

      if (a.label) {
        elements.push(text(`arrow_lbl_${ai}`, cx + 15, (startY + endY) / 2 - 5, 55, 18, a.label, {
          fontSize: 12, color: '#868e96', textAlign: 'left', opacity: 80,
        }));
      }
    });
  }

  // 底部备注
  if (config.note) {
    const noteLines = config.note.split('\n').length;
    elements.push(text('note', L.paddingX + 45, curY + 10, 500, noteLines * 15, config.note, {
      fontSize: 12, color: '#868e96', textAlign: 'left', opacity: 60,
    }));
  }

  return wrapExcalidraw(elements);
}

// 渲染一行方块
function renderItemRow(elements, layer, idPrefix, curY, L, innerW) {
  const items = layer.items || [];
  const itemCount = items.length;
  if (itemCount === 0) return;

  const totalGap = L.itemGap * (itemCount - 1);
  const itemW = layer.fullWidth
    ? innerW - 80
    : (innerW - 80 - totalGap) / itemCount;
  const startX = L.paddingX + 40;

  // 层名/标签
  if (layer.label) {
    elements.push(text(`${idPrefix}_lbl`, L.paddingX + 40, curY, innerW - 80, 22, layer.label, {
      fontSize: 14, fontFamily: 1, color: getColor(layer.color || 'gray').stroke, textAlign: 'center',
    }));
  }

  const itemY = curY + L.layerPadTop;

  items.forEach((item, ii) => {
    const isStr = typeof item === 'string';
    const itemText = isStr ? item : item.text;
    const itemColor = isStr ? (layer.color || 'gray') : (item.color || layer.color || 'gray');
    const c = getColor(itemColor);
    const itemId = `${idPrefix}_item_${ii}`;
    const textId = `${itemId}_t`;

    const w = layer.fullWidth ? innerW - 80 : itemW;
    const ix = layer.fullWidth ? startX : startX + ii * (itemW + L.itemGap);
    const fillStyle = item.fillStyle || 'solid';

    elements.push(rect(itemId, ix, itemY, w, L.itemH, {
      stroke: c.stroke, bg: c.bg, textId, fillStyle,
    }));

    const textLines = itemText.split('\n').length;
    const textH = textLines * 17;
    elements.push(text(textId, ix + 10, itemY + L.itemH / 2 - textH / 2, w - 20, textH, itemText, {
      fontSize: item.fontSize || 13, color: c.stroke, containerId: itemId,
      textAlign: 'center', verticalAlign: 'middle',
    }));
  });
}

module.exports = { generateLayered };

// ─── CLI ───
if (require.main === module) {
  const configsDir = path.join(__dirname, '..', 'configs', 'layered');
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
    const result = generateLayered(config);
    const out = path.join(outputDir, `layered-${name}.excalidraw`);
    fs.writeFileSync(out, JSON.stringify(result, null, 2));
    const layerCount = config.layers.length;
    console.log(`  layered-${name}: ${result.elements.length} elements, ${layerCount} layers`);
  });
}
