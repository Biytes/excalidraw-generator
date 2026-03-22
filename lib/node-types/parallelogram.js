/**
 * parallelogram — 平行四边形节点
 */
const { getColor, contrastText, parallelogram, text } = require('../elements');

module.exports = {
  measure(node) {
    const fontSize = node.fontSize || 12;
    const { estimateTextWidth } = require('../elements');
    const textW = estimateTextWidth(node.label || '', fontSize);
    return { w: textW + 48, h: fontSize + 32 };
  },

  render(n) {
    const c = getColor(n.color || 'blue');
    const w = n.w, h = n.h;
    const fs_ = n.fontSize || 12;
    const bg = c.fill || c.bg;
    return [
      parallelogram(n.id, n.x, n.y, w, h, { stroke: c.stroke, bg }),
      text(n.id + '_t', n.x + w * 0.2, n.y + (h - fs_) / 2, w * 0.6, fs_ + 4, n.label, {
        fontSize: fs_, color: contrastText(bg, c.stroke), textAlign: 'center',
      }),
    ];
  },
};
