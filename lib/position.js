/**
 * Excalidraw 相对定位工具库
 *
 * 解决的问题：消除 generators 中大量重复的手动坐标计算
 * 设计原则：
 *   - 纯函数，无副作用，不依赖全局状态
 *   - 统一基于 bounds { x, y, w, h } 格式
 *   - 可组合：每个函数返回 { x, y } 或 bounds，可链式使用
 *
 * 覆盖模式（从 7+ generators 提取）：
 *   1. 相对定位：below / rightOf / above / leftOf
 *   2. 居中计算：centerX / centerY / centerIn / alignCenter
 *   3. 锚点系统：anchor（top / bottom / left / right / center）
 *   4. 等距分布：distribute（stepper / milestone 模式）
 *   5. 堆叠布局：stack（替代 curY += h + gap 模式）
 *   6. 网格布局：grid（cardgrid / matrix 模式）
 */

// ─── 1. 相对定位 ───────────────────────────────

/**
 * 返回紧贴 bounds 下方的坐标
 * @param {object} bounds - { x, y, w, h }
 * @param {number} [gap=0] - 间距
 * @returns {{ x: number, y: number }}
 */
function below(bounds, gap = 0) {
  return { x: bounds.x, y: bounds.y + bounds.h + gap };
}

/**
 * 返回紧贴 bounds 右侧的坐标
 */
function rightOf(bounds, gap = 0) {
  return { x: bounds.x + bounds.w + gap, y: bounds.y };
}

/**
 * 返回紧贴 bounds 上方的坐标（新元素底边贴 bounds 顶边）
 * 需要传入新元素的高度才能定位其 y（top-left 坐标系）
 */
function above(bounds, itemH, gap = 0) {
  return { x: bounds.x, y: bounds.y - itemH - gap };
}

/**
 * 返回紧贴 bounds 左侧的坐标
 * 需要传入新元素的宽度
 */
function leftOf(bounds, itemW, gap = 0) {
  return { x: bounds.x - itemW - gap, y: bounds.y };
}

// ─── 2. 居中计算 ───────────────────────────────

/**
 * bounds 的水平中心 x
 */
function centerX(bounds) {
  return bounds.x + bounds.w / 2;
}

/**
 * bounds 的垂直中心 y
 */
function centerY(bounds) {
  return bounds.y + bounds.h / 2;
}

/**
 * bounds 的中心点
 * @returns {{ x: number, y: number }}
 */
function center(bounds) {
  return { x: centerX(bounds), y: centerY(bounds) };
}

/**
 * 将 item 居中放入 container（返回 item 应该在的 x, y）
 * @param {object} container - { x, y, w, h }
 * @param {number} itemW - 要居中的元素宽
 * @param {number} itemH - 要居中的元素高
 * @returns {{ x: number, y: number }}
 */
function centerIn(container, itemW, itemH) {
  return {
    x: container.x + (container.w - itemW) / 2,
    y: container.y + (container.h - itemH) / 2,
  };
}

/**
 * 水平居中：让 item 的水平中心对齐 reference 的水平中心
 * @param {object} reference - 参考 bounds
 * @param {number} itemW - 要对齐的元素宽度
 * @returns {number} item 的 x 坐标
 */
function alignCenterX(reference, itemW) {
  return centerX(reference) - itemW / 2;
}

/**
 * 垂直居中：让 item 的垂直中心对齐 reference 的垂直中心
 * @param {object} reference - 参考 bounds
 * @param {number} itemH - 要对齐的元素高度
 * @returns {number} item 的 y 坐标
 */
function alignCenterY(reference, itemH) {
  return centerY(reference) - itemH / 2;
}

// ─── 3. 锚点系统 ───────────────────────────────

/**
 * 获取 bounds 边上的锚点坐标
 *
 * @param {object} bounds - { x, y, w, h }
 * @param {'top'|'bottom'|'left'|'right'|'center'|'topLeft'|'topRight'|'bottomLeft'|'bottomRight'} side
 * @returns {{ x: number, y: number }}
 *
 * 用途：连线起止点、标签定位
 */
function anchor(bounds, side) {
  const cx = bounds.x + bounds.w / 2;
  const cy = bounds.y + bounds.h / 2;
  switch (side) {
    case 'top':         return { x: cx, y: bounds.y };
    case 'bottom':      return { x: cx, y: bounds.y + bounds.h };
    case 'left':        return { x: bounds.x, y: cy };
    case 'right':       return { x: bounds.x + bounds.w, y: cy };
    case 'center':      return { x: cx, y: cy };
    case 'topLeft':     return { x: bounds.x, y: bounds.y };
    case 'topRight':    return { x: bounds.x + bounds.w, y: bounds.y };
    case 'bottomLeft':  return { x: bounds.x, y: bounds.y + bounds.h };
    case 'bottomRight': return { x: bounds.x + bounds.w, y: bounds.y + bounds.h };
    default:            return { x: cx, y: cy };
  }
}

/**
 * 获取 bounds 边上带偏移的锚点
 * offset: -0.5 到 0.5，0 为中心
 * 例：anchor 是 bottom，offset=0.3 → 偏右 30% 处
 *
 * @param {object} bounds
 * @param {'top'|'bottom'|'left'|'right'} side
 * @param {number} offset - [-0.5, 0.5]，0 = 中点
 * @returns {{ x: number, y: number }}
 */
function anchorOffset(bounds, side, offset) {
  const a = anchor(bounds, side);
  if (side === 'top' || side === 'bottom') {
    a.x += bounds.w * offset;
  } else {
    a.y += bounds.h * offset;
  }
  return a;
}

// ─── 4. 等距分布 ───────────────────────────────

/**
 * 在给定区间内等距分布 N 个点（点位模式）
 *
 * 替代: spacing = totalW / (n - 1); x[i] = base + i * spacing
 * 出现在: stepper.js, milestone.js
 *
 * @param {number} count - 点的数量
 * @param {number} start - 起始坐标
 * @param {number} end - 结束坐标
 * @returns {number[]} 每个点的坐标
 *
 * 1 个点 → 居中；2+ 个点 → 均匀分布在 [start, end]
 */
function distributePoints(count, start, end) {
  if (count <= 0) return [];
  if (count === 1) return [(start + end) / 2];
  const spacing = (end - start) / (count - 1);
  return Array.from({ length: count }, (_, i) => start + i * spacing);
}

/**
 * 在给定区间内等距分布 N 个矩形（块模式）
 *
 * 替代: cardW = (usableW - gap * (cols-1)) / cols; cardX = padX + ci * (cardW + gap)
 * 出现在: cardgrid.js
 *
 * @param {number} count - 块的数量
 * @param {number} totalWidth - 可用总宽度
 * @param {number} gap - 块之间的间距
 * @param {number} [startX=0] - 起始 x
 * @returns {{ x: number, w: number }[]} 每个块的 x 和宽度
 */
function distributeBlocks(count, totalWidth, gap, startX = 0) {
  if (count <= 0) return [];
  const blockW = (totalWidth - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, i) => ({
    x: startX + i * (blockW + gap),
    w: blockW,
  }));
}

// ─── 5. 堆叠布局 ───────────────────────────────

/**
 * 纵向堆叠：给定一组 heights，计算每个元素的 y 坐标
 *
 * 替代 7 个 generator 里的 curY += h + gap 模式
 *
 * @param {number} startY - 起始 y
 * @param {number[]} heights - 每个元素的高度
 * @param {number} [gap=0] - 元素间距
 * @returns {number[]} 每个元素的 y 坐标
 *
 * @example
 * const ys = stackY(20, [40, 60, 30], 10);
 * // → [20, 70, 140]  (20, 20+40+10, 20+40+10+60+10)
 */
function stackY(startY, heights, gap = 0) {
  const positions = [];
  let y = startY;
  for (let i = 0; i < heights.length; i++) {
    positions.push(y);
    y += heights[i] + gap;
  }
  return positions;
}

/**
 * 横向堆叠：给定一组 widths，计算每个元素的 x 坐标
 *
 * @param {number} startX - 起始 x
 * @param {number[]} widths - 每个元素的宽度
 * @param {number} [gap=0] - 元素间距
 * @returns {number[]} 每个元素的 x 坐标
 */
function stackX(startX, widths, gap = 0) {
  const positions = [];
  let x = startX;
  for (let i = 0; i < widths.length; i++) {
    positions.push(x);
    x += widths[i] + gap;
  }
  return positions;
}

/**
 * 堆叠 bounds 数组：根据已有 bounds 计算下一个位置
 *
 * @param {'vertical'|'horizontal'} direction
 * @param {number} gap
 * @param {object[]} boundsList - [{ x, y, w, h }, ...]
 * @returns {{ x: number, y: number }} 下一个元素应该放的位置
 */
function stackNext(direction, gap, boundsList) {
  if (boundsList.length === 0) return { x: 0, y: 0 };
  const last = boundsList[boundsList.length - 1];
  if (direction === 'vertical') {
    return { x: last.x, y: last.y + last.h + gap };
  }
  return { x: last.x + last.w + gap, y: last.y };
}

/**
 * 计算一组 bounds 的总包围盒
 *
 * @param {object[]} boundsList - [{ x, y, w, h }, ...]
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
function boundingBox(boundsList) {
  if (boundsList.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const b of boundsList) {
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.w > maxX) maxX = b.x + b.w;
    if (b.y + b.h > maxY) maxY = b.y + b.h;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

// ─── 6. 网格布局 ───────────────────────────────

/**
 * 网格定位：给定 items 的尺寸，按网格排列，返回每个 item 的 { x, y }
 *
 * 替代: cardgrid.js / matrix.js 的手动行列计算
 *
 * @param {object} options
 * @param {number} options.cols - 列数
 * @param {{ w: number, h: number }[]} options.items - 每个元素的尺寸
 * @param {number} [options.gapX=10] - 水平间距
 * @param {number} [options.gapY=10] - 垂直间距
 * @param {number} [options.startX=0] - 网格起始 x
 * @param {number} [options.startY=0] - 网格起始 y
 * @param {'stretch'|'fixed'} [options.colMode='stretch'] - stretch: 列宽取该列最宽; fixed: 所有列同宽
 * @returns {{ positions: { x: number, y: number }[], bounds: { x: number, y: number, w: number, h: number } }}
 */
function grid({ cols, items, gapX = 10, gapY = 10, startX = 0, startY = 0, colMode = 'stretch' }) {
  if (items.length === 0) return { positions: [], bounds: { x: startX, y: startY, w: 0, h: 0 } };
  const rows = Math.ceil(items.length / cols);

  // 计算每列宽、每行高
  const colWidths = new Array(cols).fill(0);
  const rowHeights = new Array(rows).fill(0);

  items.forEach((item, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    colWidths[c] = Math.max(colWidths[c], item.w);
    rowHeights[r] = Math.max(rowHeights[r], item.h);
  });

  if (colMode === 'fixed') {
    const maxW = Math.max(...colWidths);
    colWidths.fill(maxW);
  }

  // 计算累积坐标
  const colX = stackX(startX, colWidths, gapX);
  const rowY = stackY(startY, rowHeights, gapY);

  // 定位每个 item（居中在 cell 内）
  const positions = items.map((item, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    return {
      x: colX[c] + (colWidths[c] - item.w) / 2,
      y: rowY[r] + (rowHeights[r] - item.h) / 2,
    };
  });

  const totalW = colWidths.reduce((s, w) => s + w, 0) + gapX * (cols - 1);
  const totalH = rowHeights.reduce((s, h) => s + h, 0) + gapY * (rows - 1);

  return {
    positions,
    bounds: { x: startX, y: startY, w: totalW, h: totalH },
  };
}

// ─── 7. 辅助工具 ───────────────────────────────

/**
 * 创建 bounds 对象
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
function bounds(x, y, w, h) {
  return { x, y, w, h };
}

/**
 * 扩展 bounds（增加 padding）
 * @param {object} b - { x, y, w, h }
 * @param {number} padding - 四周 padding（也可传 { top, right, bottom, left }）
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
function expand(b, padding) {
  if (typeof padding === 'number') {
    return { x: b.x - padding, y: b.y - padding, w: b.w + padding * 2, h: b.h + padding * 2 };
  }
  const { top = 0, right = 0, bottom = 0, left = 0 } = padding;
  return { x: b.x - left, y: b.y - top, w: b.w + left + right, h: b.h + top + bottom };
}

/**
 * 收缩 bounds（减少 padding）
 */
function shrink(b, padding) {
  if (typeof padding === 'number') {
    return expand(b, -padding);
  }
  const { top = 0, right = 0, bottom = 0, left = 0 } = padding;
  return expand(b, { top: -top, right: -right, bottom: -bottom, left: -left });
}

/**
 * 偏移 bounds
 * @param {object} b - { x, y, w, h }
 * @param {number} dx
 * @param {number} dy
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
function offset(b, dx, dy) {
  return { x: b.x + dx, y: b.y + dy, w: b.w, h: b.h };
}

module.exports = {
  // 相对定位
  below, rightOf, above, leftOf,
  // 居中
  centerX, centerY, center, centerIn, alignCenterX, alignCenterY,
  // 锚点
  anchor, anchorOffset,
  // 等距分布
  distributePoints, distributeBlocks,
  // 堆叠
  stackY, stackX, stackNext, boundingBox,
  // 网格
  grid,
  // 辅助
  bounds, expand, shrink, offset,
};
