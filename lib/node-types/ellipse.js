/**
 * ellipse — 椭圆节点（开始/结束节点）
 */
const { getColor, contrastText, ellipse, text } = require('../elements');

module.exports = {
  measure(node) {
    const fontSize = node.fontSize || 12;
    const { estimateTextWidth } = require('../elements');
    const textW = estimateTextWidth(node.label || '', fontSize);
    const w = (textW + 48) * 1.3;
    const h = (fontSize + 32) * 1.2;
    return { w, h };
  },

  render(n) {
    const c = getColor(n.color || 'blue');
    const w = n.w, h = n.h;
    const fs_ = n.fontSize || 12;
    const bg = c.fill || c.bg;
    return [
      ellipse(n.id, n.x, n.y, w, h, { stroke: c.stroke, bg }),
      text(n.id + '_t', n.x + 5, n.y + (h - fs_) / 2, w - 10, fs_ + 4, n.label, {
        fontSize: fs_, color: contrastText(bg, c.stroke), textAlign: 'center',
      }),
    ];
  },
};
