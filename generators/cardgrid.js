#!/usr/bin/env node
/**
 * Excalidraw 卡片网格生成器
 *
 * 多列卡片布局，每张卡片含标题+标签+要点列表
 * 适合对比展示、功能矩阵、团队介绍、SWOT
 *
 * 布局模板:
 *                    Title
 *                   Subtitle
 *
 *   ┌─ icon Title [tag] ──┐  ┌─ icon Title [tag] ──┐
 *   │                      │  │                      │
 *   │ • Bullet 1           │  │ • Bullet 1           │
 *   │ • Bullet 2           │  │ • Bullet 2           │
 *   │ • Bullet 3           │  │ • Bullet 3           │
 *   └──────────────────────┘  └──────────────────────┘
 *
 * 用法:
 *   node cardgrid.js                    → 渲染 configs/cardgrid/ 下所有
 *   node cardgrid.js framework-compare  → 渲染指定配置
 */

const { resetSeed, getColor, setStyle, setTheme, themeColor, estimateTextWidth, text, rect, line, ellipse, wrapExcalidraw } = require('../lib/elements');
const { titleBlock } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  canvasWidth: 900,
  paddingX: 50,
  paddingTop: 80,       // space for title + subtitle
  cardGap: 20,          // gap between cards horizontally
  rowGap: 20,           // gap between rows vertically
  cardPadX: 18,         // card internal horizontal padding
  cardPadTop: 16,       // card internal top padding
  cardPadBottom: 16,    // card internal bottom padding
  headerH: 30,          // height for icon + title + tag row
  bulletLineH: 20,      // height per bullet line
  bulletFontSize: 12,
  titleFontSize: 16,
};

function generateCardgrid(config) {
  resetSeed();
  if (config.style) setStyle(config.style);
  if (config.theme) setTheme(config.theme);

  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const cols = config.columns || 2;
  const cards = config.cards || [];
  const elements = [];

  const usableW = L.canvasWidth - L.paddingX * 2;
  const cardW = (usableW - L.cardGap * (cols - 1)) / cols;

  // ─── Title ───
  let contentStartY = L.paddingTop;
  const tb = titleBlock('cg', L.canvasWidth / 2, 20, config.title, config.subtitle, {
    titleFontSize: 22, subtitleFontSize: 13,
  });
  elements.push(...tb.elements);

  // ─── Group cards into rows ───
  const rows = [];
  for (let i = 0; i < cards.length; i += cols) {
    rows.push(cards.slice(i, i + cols));
  }

  // ─── Calculate card heights (uniform per row) ───
  function cardHeight(card) {
    const bullets = card.bullets || [];
    return L.cardPadTop + L.headerH + 8 + bullets.length * L.bulletLineH + L.cardPadBottom;
  }

  let curY = contentStartY;

  rows.forEach((row, ri) => {
    const rowH = Math.max(...row.map(cardHeight));

    row.forEach((card, ci) => {
      const c = getColor(card.color || 'blue');
      const cardX = L.paddingX + ci * (cardW + L.cardGap);
      const cardY = curY;
      const cid = `card_${ri}_${ci}`;

      // Card background
      elements.push(rect(cid, cardX, cardY, cardW, rowH, {
        stroke: c.stroke, bg: c.bgLight || c.bg,
        strokeWidth: 1.5, opacity: 90,
      }));

      // ─── Header row: icon + title + tag ───
      let hx = cardX + L.cardPadX;
      const hy = cardY + L.cardPadTop;

      // Icon (optional)
      if (card.icon) {
        elements.push(text(`${cid}_icon`, hx, hy - 2, 24, 24, card.icon, {
          fontSize: 18, textAlign: 'left',
        }));
        hx += 28;
      }

      // Title
      if (card.title) {
        const titleW = estimateTextWidth(card.title, L.titleFontSize, 1);
        elements.push(text(`${cid}_title`, hx, hy + 2, titleW + 5, 22, card.title, {
          fontSize: L.titleFontSize, fontFamily: 1, color: c.stroke, textAlign: 'left',
        }));
      }

      // Tag badge (top right of card)
      if (card.tag) {
        const tc = getColor(card.tagColor || card.color || 'blue');
        const tagFontSize = 10;
        const tagW = estimateTextWidth(card.tag, tagFontSize) + 16;
        const tagH = 20;
        const tagX = cardX + cardW - L.cardPadX - tagW;
        const tagY = hy + 1;
        const tagId = `${cid}_tag`;
        const tagTid = `${cid}_tag_t`;
        elements.push(rect(tagId, tagX, tagY, tagW, tagH, {
          stroke: tc.stroke, bg: tc.stroke, strokeWidth: 0, roughness: 0,
          textId: tagTid,
        }));
        elements.push(text(tagTid, tagX, tagY + 2, tagW, 16, card.tag, {
          fontSize: tagFontSize, color: '#ffffff', textAlign: 'center',
          containerId: tagId, verticalAlign: 'middle',
        }));
      }

      // ─── Separator line ───
      const sepY = hy + L.headerH + 2;
      elements.push(line(`${cid}_sep`, cardX + L.cardPadX, sepY,
        [[0, 0], [cardW - L.cardPadX * 2, 0]], {
          stroke: c.stroke, strokeWidth: 1, opacity: 25, roughness: 0,
        }));

      // ─── Bullets ───
      const bullets = card.bullets || [];
      const bulletsStartY = sepY + 10;
      const bulletsText = bullets.map(b => `• ${b}`).join('\n');
      if (bulletsText) {
        const bulletsH = bullets.length * L.bulletLineH + 4;
        elements.push(text(`${cid}_bullets`, cardX + L.cardPadX, bulletsStartY,
          cardW - L.cardPadX * 2, bulletsH, bulletsText, {
            fontSize: L.bulletFontSize, color: themeColor('label'), textAlign: 'left',
          }));
      }
    });

    curY += rowH + L.rowGap;
  });

  return wrapExcalidraw(elements);
}

module.exports = { generateCardgrid };

// ─── CLI ───
if (require.main === module) {
  runGenerator('cardgrid', generateCardgrid, c => `${c.cards.length} cards`);
}
