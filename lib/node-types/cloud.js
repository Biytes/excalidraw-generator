/**
 * cloud — 云朵节点（外部服务/云服务）
 * 使用 components.js 的 cloud 复合组件
 */

module.exports = {
  measure(node) {
    const fontSize = node.fontSize || 12;
    const { estimateTextWidth } = require('../elements');
    const lines = (node.label || '').split('\n');
    const textW = Math.max(...lines.map(l => estimateTextWidth(l, fontSize)));
    const lineH = Math.ceil(fontSize * 1.25);
    const textH = lines.length * lineH;
    const w = (textW + 48) * 1.4;
    const h = (textH + 32) * 1.5;
    return { w, h };
  },

  render(n) {
    const { cloud } = require('../components');
    const cl = cloud(n.id, n.x, n.y, n.w, n.h, n.label, {
      color: n.color, fontSize: n.fontSize || 12,
    });
    return cl.elements;
  },

  // cloud 形状不规则，需要更大的端口 gap 和避障距离
  getPort(node, side, gap = 8) {
    const { x, y, w, h } = node;
    switch (side) {
      case 'top':    return { x: x + w / 2, y: y - gap };
      case 'bottom': return { x: x + w / 2, y: y + h + gap };
      case 'left':   return { x: x - gap,         y: y + h / 2 };
      case 'right':  return { x: x + w + gap,     y: y + h / 2 };
      default:       return { x: x + w / 2, y: y + h + gap };
    }
  },

  obstaclePad: 15,
};
