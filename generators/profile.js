#!/usr/bin/env node
/**
 * Excalidraw 复合信息图生成器
 *
 * 纵向堆叠多个 section，每个 section 可以是 stepper / cardgrid / bullets
 * 适合人物画像、产品概览、项目简报
 *
 * 布局模板:
 *                    Main Title
 *                     Subtitle
 *
 *   ── Section 1: 标题 ─────────────────────────
 *   (●)━━━━━━━(●)━━━━━━━(●)━━━━━━━(●)        ← stepper
 *    Step 1    Step 2    Step 3    Step 4
 *
 *   ── Section 2: 标题 ─────────────────────────
 *   ┌──────────┐  ┌──────────┐                ← cardgrid
 *   │  Card 1  │  │  Card 2  │
 *   │  • item  │  │  • item  │
 *   └──────────┘  └──────────┘
 *
 *   ── Section 3: 标题 ─────────────────────────
 *   • Point 1                                  ← bullets
 *   • Point 2
 *
 * 用法:
 *   node profile.js                   → 渲染 configs/profile/ 下所有
 *   node profile.js project-overview  → 渲染指定配置
 */

const { resetSeed, getColor, setStyle, setTheme, themeColor, estimateTextWidth, text, rect, line, ellipse, wrapExcalidraw } = require('../lib/elements');
const { titleBlock, sectionHeader } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  canvasWidth: 1000,
  paddingX: 60,
  titleY: 20,
  sectionGap: 40,       // gap between sections
  sectionHeaderH: 40,   // section header height
  // stepper sub-layout
  stepCircleR: 22,
  stepGap: 14,
  // cardgrid sub-layout
  cardGap: 16,
  cardPadX: 14,
  cardPadTop: 14,
  cardPadBottom: 14,
  cardHeaderH: 28,
  cardBulletLineH: 18,
  // bullets sub-layout
  bulletLineH: 22,
};

function generateProfile(config) {
  resetSeed();
  if (config.style) setStyle(config.style);
  if (config.theme) setTheme(config.theme);

  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const sections = config.sections || [];
  const elements = [];
  let idx = 0; // unique ID counter

  const usableW = L.canvasWidth - L.paddingX * 2;

  // ─── Main Title ───
  let curY = L.titleY;
  const tb = titleBlock('pf', L.canvasWidth / 2, curY, config.title, config.subtitle, {
    titleFontSize: 26, subtitleFontSize: 13,
  });
  elements.push(...tb.elements);
  curY += tb.bounds.h + 20;

  // ─── Sections ───
  sections.forEach((section, si) => {
    const sid = `s${si}`;

    // Section header: title + horizontal line
    if (section.title) {
      const sh = sectionHeader(sid, L.paddingX, curY, L.canvasWidth - L.paddingX, section.title, {
        fontSize: 16, h: L.sectionHeaderH,
      });
      elements.push(...sh.elements);
      curY += L.sectionHeaderH;
    }

    // ─── Section type: stepper ───
    if (section.type === 'stepper') {
      const steps = section.steps || [];
      const r = L.stepCircleR;
      const stepSpacing = steps.length > 1 ? usableW / (steps.length - 1) : 0;
      const circleY = curY + r + 10;

      // Connecting line
      if (steps.length > 1) {
        elements.push(line(`${sid}_conn`, L.paddingX - 10, circleY,
          [[0, 0], [usableW + 20, 0]], {
            stroke: themeColor('axis'), strokeWidth: 2.5, roughness: 0,
          }));
      }

      let maxBottom = circleY + r;

      steps.forEach((step, i) => {
        const cx = L.paddingX + (steps.length === 1 ? usableW / 2 : i * stepSpacing);
        const c = getColor(step.color || 'blue');
        const p = `${sid}_step${i}`;

        // Circle
        elements.push(ellipse(`${p}_c`, cx - r, circleY - r, r * 2, r * 2, {
          stroke: c.stroke, bg: c.fill || c.bg,
        }));

        // Icon
        const icon = step.icon || String(i + 1);
        const iconFs = icon.length > 1 ? 11 : 15;
        const iconW = estimateTextWidth(icon, iconFs, 1);
        elements.push(text(`${p}_icon`, cx - iconW / 2, circleY - iconFs * 0.5, iconW + 2, iconFs + 4, icon, {
          fontSize: iconFs, fontFamily: 1, color: c.stroke, textAlign: 'center',
        }));

        // Title below
        let sy = circleY + r + L.stepGap;
        if (step.title) {
          const tw = estimateTextWidth(step.title, 13, 1);
          elements.push(text(`${p}_t`, cx - tw / 2 - 4, sy, tw + 8, 18, step.title, {
            fontSize: 13, fontFamily: 1, color: themeColor('title'), textAlign: 'center',
          }));
          sy += 20;
        }

        // Tag
        if (step.tag) {
          const tc = getColor(step.tagColor || step.color || 'blue');
          const tagW = estimateTextWidth(step.tag, 9) + 14;
          const tagH = 18;
          const tagId = `${p}_tag`;
          const tagTid = `${p}_tag_t`;
          elements.push(rect(tagId, cx - tagW / 2, sy, tagW, tagH, {
            stroke: tc.stroke, bg: tc.stroke, strokeWidth: 0, roughness: 0, textId: tagTid,
          }));
          elements.push(text(tagTid, cx - tagW / 2, sy + 2, tagW, 14, step.tag, {
            fontSize: 9, color: '#ffffff', textAlign: 'center',
            containerId: tagId, verticalAlign: 'middle',
          }));
          sy += tagH;
        }

        if (sy > maxBottom) maxBottom = sy;
      });

      curY = maxBottom + 10;
    }

    // ─── Section type: cardgrid ───
    else if (section.type === 'cardgrid') {
      const cols = section.columns || 2;
      const cards = section.cards || [];
      const cardW = (usableW - L.cardGap * (cols - 1)) / cols;

      // Group into rows
      const cardRows = [];
      for (let i = 0; i < cards.length; i += cols) {
        cardRows.push(cards.slice(i, i + cols));
      }

      function cardH(card) {
        const bullets = card.bullets || [];
        return L.cardPadTop + L.cardHeaderH + 8 + bullets.length * L.cardBulletLineH + L.cardPadBottom;
      }

      cardRows.forEach((row, ri) => {
        const rowH = Math.max(...row.map(cardH));
        row.forEach((card, ci) => {
          const c = getColor(card.color || 'blue');
          const cx = L.paddingX + ci * (cardW + L.cardGap);
          const cy = curY;
          const p = `${sid}_card${ri}_${ci}`;

          // Card bg
          elements.push(rect(`${p}_bg`, cx, cy, cardW, rowH, {
            stroke: c.stroke, bg: c.bgLight || c.bg,
            strokeWidth: 1.5, opacity: 85,
          }));

          // Title
          let hx = cx + L.cardPadX;
          const hy = cy + L.cardPadTop;
          if (card.icon) {
            elements.push(text(`${p}_icon`, hx, hy - 1, 20, 20, card.icon, {
              fontSize: 15, textAlign: 'left',
            }));
            hx += 22;
          }
          if (card.title) {
            elements.push(text(`${p}_title`, hx, hy, estimateTextWidth(card.title, 14, 1) + 5, 20, card.title, {
              fontSize: 14, fontFamily: 1, color: c.stroke, textAlign: 'left',
            }));
          }

          // Tag
          if (card.tag) {
            const tc = getColor(card.tagColor || card.color || 'blue');
            const tagW = estimateTextWidth(card.tag, 9) + 14;
            const tagH = 18;
            const tagId = `${p}_tag`;
            const tagTid = `${p}_tag_t`;
            elements.push(rect(tagId, cx + cardW - L.cardPadX - tagW, hy, tagW, tagH, {
              stroke: tc.stroke, bg: tc.stroke, strokeWidth: 0, roughness: 0, textId: tagTid,
            }));
            elements.push(text(tagTid, cx + cardW - L.cardPadX - tagW, hy + 2, tagW, 14, card.tag, {
              fontSize: 9, color: '#ffffff', textAlign: 'center',
              containerId: tagId, verticalAlign: 'middle',
            }));
          }

          // Separator
          const sepY = hy + L.cardHeaderH;
          elements.push(line(`${p}_sep`, cx + L.cardPadX, sepY,
            [[0, 0], [cardW - L.cardPadX * 2, 0]], {
              stroke: c.stroke, strokeWidth: 1, opacity: 20, roughness: 0,
            }));

          // Bullets
          const bullets = card.bullets || [];
          if (bullets.length) {
            const bt = bullets.map(b => `• ${b}`).join('\n');
            elements.push(text(`${p}_bullets`, cx + L.cardPadX, sepY + 8,
              cardW - L.cardPadX * 2, bullets.length * L.cardBulletLineH + 4, bt, {
                fontSize: 11, color: themeColor('label'), textAlign: 'left',
              }));
          }
        });
        curY += rowH + L.cardGap;
      });
    }

    // ─── Section type: bullets ───
    else if (section.type === 'bullets') {
      const items = section.items || [];
      const bt = items.map(b => `• ${b}`).join('\n');
      const bh = items.length * L.bulletLineH + 4;
      elements.push(text(`${sid}_bullets`, L.paddingX, curY, usableW, bh, bt, {
        fontSize: 13, color: themeColor('label'), textAlign: 'left',
      }));
      curY += bh;
    }

    curY += L.sectionGap;
  });

  return wrapExcalidraw(elements);
}

module.exports = { generateProfile };

// ─── CLI ───
if (require.main === module) {
  runGenerator('profile', generateProfile, c => `${c.sections.length} sections`);
}
