#!/usr/bin/env node
/**
 * Excalidraw 水平步骤条生成器
 *
 * 实心圆+分段上色连接线+标题+标签+描述
 * 适合流程阶段、用户旅程、成长路径、进度展示
 *
 * 布局模板:
 *                          Title
 *                         Subtitle
 *
 *       ●━━━━━━━━━━━●━━━━━━━━━━━●─ ─ ─ ─ ─ ─●─ ─ ─ ─ ─ ─○
 *      (1)  green  (2)  green  (3)   grey   (4)   grey   (5)
 *       ↑ solid     ↑ solid    ↑ solid      ↑ outline   ↑ outline
 *     Title 1     Title 2     Title 3      Title 4     Title 5
 *     [Tag]       [Tag]       [Tag]        [Tag]       [Tag]
 *     desc        desc        desc         desc        desc
 *
 *   ● = solid fill circle (done/active steps)
 *   ○ = outline circle (pending/grey steps)
 *   ━ = colored segment (step color)
 *   ─ = grey segment (pending)
 *
 * v2: 迁移到 components（titleBlock, stepCircle, tagBadge）
 *
 * 用法:
 *   node stepper.js                    → 渲染 configs/stepper/ 下所有
 *   node stepper.js onboarding         → 渲染指定配置
 */

const { resetSeed, getColor, setStyle, setTheme, themeColor, isDark, estimateTextWidth, text, line, wrapExcalidraw } = require('../lib/elements');
const { titleBlock, stepCircle, tagBadge } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  canvasWidth: 1100,
  paddingX: 110,
  titleY: 20,
  circleY: 155,        // circle center Y — pushed down for breathing room
  circleR: 36,         // bigger circles for visual weight
  titleFontSize: 17,   // step title size
  titleGap: 18,        // gap: circle bottom → step title
  tagGap: 6,           // gap: step title → tag
  descGap: 10,         // gap: tag → description
  descMaxW: 180,       // max width for description text
  descFontSize: 12,
  connectorW: 4,       // connector segment width
};

// Grey/pending color names — these get outline circles instead of solid
const GREY_COLORS = new Set(['gray', 'pending', 'done']);

function generateStepper(config) {
  resetSeed();
  if (config.style) setStyle(config.style);
  if (config.theme) setTheme(config.theme);

  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const steps = config.steps || [];
  const elements = [];
  const r = L.circleR;

  const usableW = L.canvasWidth - L.paddingX * 2;
  const spacing = steps.length > 1 ? usableW / (steps.length - 1) : 0;

  // Pre-calculate step positions
  const positions = steps.map((_, i) =>
    L.paddingX + (steps.length === 1 ? usableW / 2 : i * spacing)
  );

  // ─── Title (using titleBlock component) ───
  const tb = titleBlock('stepper', L.canvasWidth / 2, L.titleY, config.title, config.subtitle, {
    titleFontSize: 24, subtitleFontSize: 13,
  });
  elements.push(...tb.elements);

  // ─── Connector segments (drawn first = behind circles) ───
  for (let i = 0; i < steps.length - 1; i++) {
    const x1 = positions[i] + r;       // right edge of circle i
    const x2 = positions[i + 1] - r;   // left edge of circle i+1
    const segW = x2 - x1;
    if (segW <= 0) continue;

    const c = getColor(steps[i].color || 'blue');
    const isGrey = GREY_COLORS.has(steps[i].color);

    elements.push(line(`seg_${i}`, x1, L.circleY,
      [[0, 0], [segW, 0]], {
        stroke: isGrey ? themeColor('axis') : c.stroke,
        strokeWidth: L.connectorW,
        roughness: 0,
        opacity: isGrey ? 40 : 100,
      }));
  }

  // ─── Steps ───
  steps.forEach((step, i) => {
    const cx = positions[i];
    const isGrey = GREY_COLORS.has(step.color);

    // ─── Circle (using stepCircle component) ───
    const sc = stepCircle(`step${i}`, cx, L.circleY, r, step.icon || String(i + 1), {
      color: step.color || 'blue',
      isPending: isGrey,
      fontSize: 24,
    });
    elements.push(...sc.elements);

    // ─── Step title ───
    let curY = L.circleY + r + L.titleGap;
    if (step.title) {
      const titleW = estimateTextWidth(step.title, L.titleFontSize, 1);
      elements.push(text(`stitle_${i}`, cx - titleW / 2 - 5, curY, titleW + 10, 24, step.title, {
        fontSize: L.titleFontSize, fontFamily: 1,
        color: isGrey ? themeColor('muted') : themeColor('title'),
        textAlign: 'center',
      }));
      curY += 26;
    }

    // ─── Tag badge (using tagBadge component) ───
    if (step.tag) {
      curY += L.tagGap;
      const tb = tagBadge(`tag_${i}`, cx, curY, step.tag, step.tagColor || step.color || 'blue', {
        fontSize: 11, h: 24, padX: 11,
      });
      elements.push(...tb.elements);
      curY += 24;
    }

    // ─── Description ───
    if (step.desc) {
      curY += L.descGap;
      const descLines = step.desc.split('\n');
      const descH = descLines.length * 17 + 4;
      elements.push(text(`desc_${i}`, cx - L.descMaxW / 2, curY, L.descMaxW, descH, step.desc, {
        fontSize: L.descFontSize, color: themeColor('muted'), textAlign: 'center',
      }));
    }
  });

  return wrapExcalidraw(elements);
}

module.exports = { generateStepper };

// ─── CLI ───
if (require.main === module) {
  runGenerator('stepper', generateStepper, c => `${c.steps.length} steps`);
}
