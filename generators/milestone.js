#!/usr/bin/env node
/**
 * Excalidraw 里程碑时间线生成器
 *
 * 水平轴线 + 圆点 + 上下交替卡片，适合项目里程碑、推进进度
 *
 * 布局模板:
 *   ┌──────────┐              ┌──────────┐
 *   │  Card 1  │              │  Card 3  │
 *   └────┬─────┘              └────┬─────┘
 *        │  2.1-2.28               │  3.2-3.31
 *   ─────●──────────●─────────────●──────────●────
 *                   │  3.17                   │  3.15-3.31
 *              ┌────┴─────┐              ┌────┴─────┐
 *              │  Card 2  │              │  Card 4  │
 *              └──────────┘              └──────────┘
 *
 * 用法:
 *   node milestone.js                    → 渲染 configs/milestone/ 下所有
 *   node milestone.js xfund-progress     → 渲染指定配置
 */

const { resetSeed, getColor, contrastText, setStyle, setTheme, themeColor, estimateTextWidth, text, rect, line, ellipse, wrapExcalidraw } = require('../lib/elements');
const { titleBlock } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  canvasWidth: 1200,
  paddingLeft: 80,
  paddingRight: 80,
  titleY: 20,
  axisY: 260,            // 水平轴线 Y
  cardW: 180,            // 卡片宽
  cardH: 60,             // 卡片高（无 subtitle）
  cardHWithSub: 80,      // 卡片高（有 subtitle）
  cardGap: 30,           // 卡片到轴线的垂直间距
  connectorLen: 30,      // 连接线长度（= cardGap）
  dotR: 6,               // 圆点半径
  dateOffsetY: 8,        // 日期标签距轴线的偏移
};

function generateMilestone(config) {
  resetSeed();
  if (config.style) setStyle(config.style);
  if (config.theme) setTheme(config.theme);

  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const items = config.items || [];
  const elements = [];

  const axisStartX = L.paddingLeft;
  const axisEndX = L.canvasWidth - L.paddingRight;
  const axisW = axisEndX - axisStartX;

  // 每个 item 的 x 均匀分布
  const spacing = items.length > 1 ? axisW / (items.length - 1) : 0;
  const itemPositions = items.map((_, i) => {
    if (items.length === 1) return axisStartX + axisW / 2;
    return axisStartX + i * spacing;
  });

  // 标题
  const tb = titleBlock('ms', L.canvasWidth / 2, L.titleY, config.title, null, { titleFontSize: 24 });
  elements.push(...tb.elements);

  // 水平轴线 — 两端各延伸 30px
  const lineExtend = 30;
  elements.push(line('axis', axisStartX - lineExtend, L.axisY,
    [[0, 0], [axisW + lineExtend * 2, 0]], {
      stroke: themeColor('axis'), strokeWidth: 2,
    }));

  // 每个 item
  items.forEach((item, i) => {
    const cx = itemPositions[i];
    const c = getColor(item.color || 'blue');
    const globalSide = config.side || 'top';
    const isTop = item.side
      ? item.side === 'top'
      : globalSide === 'alternate' ? (i % 2 === 0) : globalSide === 'top';
    const hasSub = !!item.subtitle;
    const cardH = hasSub ? L.cardHWithSub : L.cardH;
    const cardW = item.width || L.cardW;

    // 圆点
    const dotId = `dot_${i}`;
    elements.push(ellipse(dotId, cx - L.dotR, L.axisY - L.dotR, L.dotR * 2, L.dotR * 2, {
      stroke: c.stroke, bg: c.stroke,
    }));

    // 连接线
    const connId = `conn_${i}`;
    if (isTop) {
      elements.push(line(connId, cx, L.axisY - L.dotR,
        [[0, 0], [0, -(L.connectorLen - L.dotR)]], {
          stroke: c.stroke, strokeWidth: 1.5,
        }));
    } else {
      elements.push(line(connId, cx, L.axisY + L.dotR,
        [[0, 0], [0, L.connectorLen - L.dotR]], {
          stroke: c.stroke, strokeWidth: 1.5,
        }));
    }

    // 卡片
    const cardId = `card_${i}`;
    const cardTextId = `card_text_${i}`;
    const cardX = cx - cardW / 2;
    let cardY;
    if (isTop) {
      cardY = L.axisY - L.connectorLen - cardH;
    } else {
      cardY = L.axisY + L.connectorLen;
    }

    elements.push(rect(cardId, cardX, cardY, cardW, cardH, {
      stroke: c.stroke, bg: c.fill || c.bg, textId: cardTextId,
      strokeWidth: 0, roughness: 0,
    }));

    // 卡片标题
    const cardBg = c.fill || c.bg;
    const titleText = item.name;
    elements.push(text(cardTextId, cardX + 10, cardY + (hasSub ? cardH * 0.3 : cardH / 2) - 10, cardW - 20, 20, titleText, {
      fontSize: 15, fontFamily: 1,
      color: contrastText(cardBg, c.stroke), containerId: cardId,
      textAlign: 'center', verticalAlign: hasSub ? 'top' : 'middle',
    }));

    // 副标题
    if (hasSub) {
      const subId = `card_sub_${i}`;
      elements.push(text(subId, cardX + 10, cardY + cardH * 0.55, cardW - 20, 20, item.subtitle, {
        fontSize: 12, fontFamily: 3,
        color: c.stroke, textAlign: 'center',
        opacity: 70,
      }));
    }

    // 日期标签
    if (item.date) {
      const dateId = `date_${i}`;
      const dateFontSize = 11;
      const dateW = estimateTextWidth(item.date, dateFontSize, 3) + 10;
      let dateY;
      if (isTop) {
        dateY = L.axisY + L.dateOffsetY;
      } else {
        dateY = L.axisY - L.dateOffsetY - 16;
      }
      elements.push(text(dateId, cx - dateW / 2, dateY, dateW, 16, item.date, {
        fontSize: dateFontSize, fontFamily: 3,
        color: themeColor('muted'), textAlign: 'center',
      }));
    }
  });

  return wrapExcalidraw(elements);
}

module.exports = { generateMilestone };

// ─── CLI ───
if (require.main === module) {
  runGenerator('milestone', generateMilestone, c => `${c.items.length} items`);
}
