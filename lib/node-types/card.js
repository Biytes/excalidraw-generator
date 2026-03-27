/**
 * card — 富卡片节点（icon + title + tag badge + separator + bullets）
 * 对标 generators/cardgrid.js 的卡片渲染
 */
const { estimateTextWidth, getColor, themeColor, rect, text, line } = require('../elements');

module.exports = {
  measure(node) {
    const fontSize = node.fontSize || 12;
    const textW = estimateTextWidth(node.label || '', fontSize, 1);
    const bullets = node.bullets || [];
    const padTop = 16, headerH = 28, bulletLineH = 20, padBot = 16;
    const w = Math.max(textW + 48, 240);
    const h = padTop + headerH + 8 + bullets.length * bulletLineH + padBot;
    return { w, h };
  },

  render(n) {
    const c = getColor(n.color || 'blue');
    const els = [];
    const w = n.w, h = n.h;
    const padX = 18, padTop = 16, headerH = 28, bulletLineH = 20;
    const titleFs = n.titleFontSize || 16;
    const bulletFs = n.bulletFontSize || 12;

    // 卡片背景
    els.push(rect(n.id, n.x, n.y, w, h, {
      stroke: c.stroke, bg: c.bgLight || c.bg,
      strokeWidth: 1.5, opacity: 90,
    }));

    let hx = n.x + padX;
    const hy = n.y + padTop;

    // Icon
    if (n.icon) {
      els.push(text(`${n.id}_icon`, hx, hy - 2, 24, 24, n.icon, { fontSize: 18, textAlign: 'left' }));
      hx += 28;
    }

    // Title
    if (n.label) {
      const titleW = estimateTextWidth(n.label, titleFs, 1);
      els.push(text(`${n.id}_title`, hx, hy + 2, titleW + 5, 22, n.label, {
        fontSize: titleFs, fontFamily: 1, color: c.stroke, textAlign: 'left',
      }));
    }

    // Tag badge (top right)
    if (n.tag) {
      const tc = getColor(n.tagColor || n.color || 'blue');
      const tagFs = 10;
      const tagW = estimateTextWidth(n.tag, tagFs) + 16;
      const tagH = 20;
      const tagX = n.x + w - padX - tagW;
      const tagY = hy + 1;
      els.push(rect(`${n.id}_tag`, tagX, tagY, tagW, tagH, {
        stroke: tc.stroke, bg: tc.stroke, strokeWidth: 0, roughness: 0, textId: `${n.id}_tag_t`,
      }));
      els.push(text(`${n.id}_tag_t`, tagX, tagY + 2, tagW, 16, n.tag, {
        fontSize: tagFs, color: '#ffffff', textAlign: 'center',
        containerId: `${n.id}_tag`, verticalAlign: 'middle',
      }));
    }

    // Separator line
    const sepY = hy + headerH + 2;
    els.push(line(`${n.id}_sep`, n.x + padX, sepY,
      [[0, 0], [w - padX * 2, 0]], {
        stroke: c.stroke, strokeWidth: 1, opacity: 25, roughness: 0,
      }));

    // Bullets
    if (n.bullets && n.bullets.length > 0) {
      const bulletsStartY = sepY + 10;
      const bulletsText = n.bullets.map(b => `\u2022 ${b}`).join('\n');
      const bulletsH = n.bullets.length * bulletLineH + 4;
      els.push(text(`${n.id}_bullets`, n.x + padX, bulletsStartY,
        w - padX * 2, bulletsH, bulletsText, {
          fontSize: bulletFs, color: themeColor('label'), textAlign: 'left',
        }));
    }

    return els;
  },
};
