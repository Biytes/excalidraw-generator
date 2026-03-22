/**
 * rect — 矩形节点（默认类型）
 *
 * 含 time bar 变体：当 node.start 存在时，启用自适应字号 + 溢出截断
 */
const { estimateTextWidth, getColor, contrastText, themeColor, rect, text } = require('../elements');

function fitLabel(label, barW, preferredFs, minFs = 7) {
  const availW = Math.max(barW - 16, 0);
  let fs = preferredFs;
  while (fs > minFs && estimateTextWidth(label, fs) > availW) fs--;
  const overflow = estimateTextWidth(label, fs) > availW;
  let inBarLabel = label;
  if (overflow) {
    while (inBarLabel.length > 1 && estimateTextWidth(inBarLabel.slice(0, -1) + '\u2026', fs) > availW) {
      inBarLabel = inBarLabel.slice(0, -1);
    }
    if (inBarLabel.length < label.length) inBarLabel = inBarLabel + '\u2026';
  }
  return { fs, inBarLabel, fullLabel: label, overflow };
}

module.exports = {
  measure(node) {
    const fontSize = node.fontSize || 12;
    const textW = estimateTextWidth(node.label || '', fontSize);
    return { w: textW + 48, h: fontSize + 32 };
  },

  render(n) {
    const c = getColor(n.color || 'blue');
    const els = [];
    const w = n.w, h = n.h;
    const fs_ = n.fontSize || 12;

    const sw = n.strokeWidth || (n._isSubtask ? 1 : 2);
    const barBg = n._isSubtask ? (c.bgLight || c.bg) : (c.fill || c.bg);
    const barStroke = n._isSubtask ? (c.bg || c.stroke) : c.stroke;
    const barOpacity = n._isSubtask ? 75 : 100;
    const textColor = contrastText(barBg, c.text || c.stroke);

    els.push(rect(n.id, n.x, n.y, w, h, {
      stroke: barStroke, bg: barBg, textId: n.id + '_t',
      strokeWidth: sw, strokeStyle: n.strokeStyle, opacity: barOpacity,
    }));

    if (n.start !== undefined) {
      // 时间 bar 变体
      const { fs: aFs, inBarLabel, fullLabel, overflow } = fitLabel(n.label || '', w, fs_);
      els.push(text(n.id + '_t', n.x + 8, n.y + (h - aFs) / 2, w - 16, aFs + 4, inBarLabel, {
        fontSize: aFs, color: textColor, containerId: n.id,
        textAlign: 'center', verticalAlign: 'middle',
      }));
      if (overflow && !n._noFloatLabel) {
        const floatFs = n._isSubtask ? 8 : 9;
        const floatW = estimateTextWidth(fullLabel, floatFs) + 8;
        els.push(text(n.id + '_float', n.x, n.y - floatFs - 5, floatW, floatFs + 4, fullLabel, {
          fontSize: floatFs, color: themeColor('labelSecondary'), textAlign: 'left',
        }));
      }
    } else {
      els.push(text(n.id + '_t', n.x + 8, n.y + (h - fs_) / 2, w - 16, fs_ + 4, n.label, {
        fontSize: fs_, color: textColor, containerId: n.id,
        textAlign: 'center', verticalAlign: 'middle',
      }));
    }

    return els;
  },
};
