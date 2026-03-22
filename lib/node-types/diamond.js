/**
 * diamond — 菱形节点（决策节点）
 */
const { getColor, contrastText, diamond, text } = require('../elements');

module.exports = {
  measure(node) {
    const fontSize = node.fontSize || 12;
    const { estimateTextWidth } = require('../elements');
    const textW = estimateTextWidth(node.label || '', fontSize);
    const w = (textW + 48) * 1.6;
    const h = (fontSize + 32) * 1.6;
    return { w, h };
  },

  render(n) {
    const c = getColor(n.color || 'blue');
    const w = n.w, h = n.h;
    const fs_ = n.fontSize || 12;
    const bg = c.fill || c.bg;
    return [
      diamond(n.id, n.x, n.y, w, h, { stroke: c.stroke, bg, textId: n.id + '_t' }),
      text(n.id + '_t', n.x + w * 0.15, n.y + (h - (fs_ + 4)) / 2, w * 0.7, fs_ + 4, n.label, {
        fontSize: Math.min(fs_, 10), color: contrastText(bg, c.stroke), containerId: n.id, textAlign: 'center',
      }),
    ];
  },

  // 端口在菱形顶点（和 bbox 中心一致，因为顶点在 bbox 边中点）
  // 但分散范围更小：菱形边缘倾斜，可用分散宽度约为 w 的 60%
  portSpreadRange(node, side) {
    return (side === 'top' || side === 'bottom') ? node.w * 0.6 : node.h * 0.6;
  },
};
