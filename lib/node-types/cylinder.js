/**
 * cylinder — 圆柱体节点（数据库/存储）
 * 使用 components.js 的 cylinder 复合组件
 */

module.exports = {
  measure(node) {
    const fontSize = node.fontSize || 12;
    const { estimateTextWidth } = require('../elements');
    const textW = estimateTextWidth(node.label || '', fontSize);
    return { w: textW + 48, h: fontSize + 32 + 20 }; // +20 for cap
  },

  render(n) {
    const { cylinder } = require('../components');
    const cyl = cylinder(n.id, n.x, n.y, n.w, n.h, n.label, {
      color: n.color, fontSize: n.fontSize || 10,
    });
    return cyl.elements;
  },
};
