/**
 * milestone — 里程碑菱形
 *
 * 布局：
 *     M/D        ← 日期在菱形上方
 *      ◇ label   ← 标签在菱形右侧
 */
const { estimateTextWidth, getColor, diamond, text } = require('../elements');

module.exports = {
  measure(node) {
    const fontSize = node.fontSize || 12;
    const textW = estimateTextWidth(node.label || '', fontSize);
    const w = (textW + 48) * 1.6;
    const h = (fontSize + 32) * 1.6;
    return { w, h };
  },

  render(n) {
    const c = getColor(n.color || 'blue');
    const w = n.w, h = n.h;
    const fs_ = n.fontSize || 12;
    const els = [];

    // 菱形
    els.push(diamond(n.id, n.x, n.y, w, h, { stroke: c.stroke, bg: c.bg }));

    // 日期在菱形上方（从 start 字段提取 M/D）
    if (n.start) {
      const d = new Date(n.start);
      const dateStr = `${d.getMonth() + 1}/${d.getDate()}`;
      const dateW = estimateTextWidth(dateStr, 10) + 8;
      els.push(text(n.id + '_date', n.x + w / 2 - dateW / 2, n.y - 16, dateW, 14, dateStr, {
        fontSize: 10, color: c.stroke, textAlign: 'center', opacity: 80,
      }));
    }

    // 标签在菱形右侧
    if (n.label) {
      const labelFs = Math.min(fs_, 11);
      const labelW = estimateTextWidth(n.label, labelFs) + 8;
      els.push(text(n.id + '_t', n.x + w + 4, n.y + (h - labelFs) / 2, labelW, labelFs + 4, n.label, {
        fontSize: labelFs, color: c.stroke, textAlign: 'left',
      }));
    }

    return els;
  },

  portSpreadRange(node, side) {
    return (side === 'top' || side === 'bottom') ? node.w * 0.5 : node.h * 0.5;
  },
};
