/**
 * milestone — 里程碑菱形
 *
 * 两种布局模式：
 *
 * 默认（底部）：
 *     M/D        ← 日期在菱形上方
 *      ◇ label   ← 标签在菱形右侧
 *
 * _atTop（顶部，group 模式）：
 *      ◇ M/D label   ← 日期合并进标签，放菱形右侧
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

    if (n._atTop) {
      // ── 顶部模式：日期合并进标签，一个文本放右侧 ──
      const labelFs = Math.min(fs_, 11);
      let labelText = n.label || '';
      if (n.start) {
        const d = new Date(n.start);
        labelText = `${d.getMonth() + 1}/${d.getDate()} ${labelText}`;
      }
      const labelW = estimateTextWidth(labelText, labelFs) + 8;
      let labelX = n.x + w + 4;
      let textAlign = 'left';
      // 避让 Today 线
      if (n._todayX !== undefined) {
        const labelRight = labelX + labelW;
        if (n._todayX >= labelX - 10 && n._todayX <= labelRight + 10) {
          labelX = n.x - labelW - 4;
          textAlign = 'right';
        }
      }
      els.push(text(n.id + '_t', labelX, n.y + (h - labelFs) / 2, labelW, labelFs + 4, labelText, {
        fontSize: labelFs, color: c.stroke, textAlign,
      }));
    } else {
      // ── 默认模式：日期在上方，标签在右侧 ──
      if (n.start) {
        const d = new Date(n.start);
        const dateStr = `${d.getMonth() + 1}/${d.getDate()}`;
        const dateW = estimateTextWidth(dateStr, 10) + 8;
        let dateX = n.x + w / 2 - dateW / 2;
        // 避让 Today 线
        if (n._todayX !== undefined) {
          const dist = n._todayX - (dateX + dateW / 2);
          if (Math.abs(dist) < 40) dateX = n._todayX - 50;
        }
        els.push(text(n.id + '_date', dateX, n.y - 16, dateW, 14, dateStr, {
          fontSize: 10, color: c.stroke, textAlign: 'center', opacity: 80,
        }));
      }

      if (n.label) {
        const labelFs = Math.min(fs_, 11);
        const labelW = estimateTextWidth(n.label, labelFs) + 8;
        let labelX = n.x + w + 4;
        let textAlign = 'left';
        // 避让 Today 线
        if (n._todayX !== undefined) {
          const labelRight = labelX + labelW;
          if (n._todayX >= labelX - 10 && n._todayX <= labelRight + 10) {
            labelX = n.x - labelW - 4;
            textAlign = 'right';
          }
        }
        els.push(text(n.id + '_t', labelX, n.y + (h - labelFs) / 2, labelW, labelFs + 4, n.label, {
          fontSize: labelFs, color: c.stroke, textAlign,
        }));
      }
    }

    return els;
  },

  portSpreadRange(node, side) {
    return (side === 'top' || side === 'bottom') ? node.w * 0.5 : node.h * 0.5;
  },
};
