#!/usr/bin/env node
/**
 * Excalidraw 时间线/阶段条生成器
 *
 * 水平色块 + 上下交替标注线，适合初始化流程、生命周期阶段
 *
 * 用法:
 *   node timeline.js                       → 渲染 configs/timeline/ 下所有
 *   node timeline.js sdk-init-phases       → 渲染指定配置
 */

const { resetSeed, getColor, contrastText, estimateTextWidth, text, rect, line, wrapExcalidraw } = require('../lib/elements');
const { titleBlock } = require('../lib/components');
const { runGenerator } = require('../lib/cli');

const DEFAULT_LAYOUT = {
  canvasWidth: 1000,
  paddingLeft: 80,
  paddingRight: 60,
  titleY: 30,
  phaseY: 180,        // 色块条 y
  phaseH: 60,         // 色块条高度
  phaseGap: 0,        // 色块间距（0=紧贴）
  annotationLen: 50,   // 标注线长度
  annotationGap: 5,    // 标注线与色块间距
};

function generateTimeline(config) {
  resetSeed();
  const L = { ...DEFAULT_LAYOUT, ...config.layout };
  const phases = config.phases || [];
  const elements = [];
  const totalW = L.canvasWidth - L.paddingLeft - L.paddingRight;
  const phaseW = (totalW - L.phaseGap * (phases.length - 1)) / phases.length;

  // 标题
  const tb = titleBlock('tl', L.canvasWidth / 2, L.titleY, config.title, null, {
    titleFontSize: 32,
  });
  elements.push(...tb.elements);

  // 色块 + 标注
  phases.forEach((phase, i) => {
    const c = getColor(phase.color);
    const px = L.paddingLeft + i * (phaseW + L.phaseGap);
    const phaseId = `phase_${i}`;
    const textId = `${phaseId}_t`;

    // 色块
    elements.push(rect(phaseId, px, L.phaseY, phaseW, L.phaseH, {
      stroke: c.stroke, bg: c.fill || c.bg, textId,
    }));

    // 色块内文字
    const phaseBg = c.fill || c.bg;
    const label = phase.done ? `${phase.name} \u2714\uFE0F` : phase.name;
    elements.push(text(textId, px + 10, L.phaseY + L.phaseH / 2 - 10, phaseW - 20, 20, label, {
      fontSize: 16, fontFamily: phase.done ? 1 : 3,
      color: contrastText(phaseBg, c.stroke), containerId: phaseId,
      textAlign: 'center', verticalAlign: 'middle',
    }));

    // 标注线 + 标注文字（上下交替）
    if (phase.annotation) {
      const side = phase.side || (i % 2 === 0 ? 'top' : 'bottom');
      const centerX = px + phaseW / 2;
      const lineId = `anno_line_${i}`;
      const labelId = `anno_label_${i}`;
      const annoLines = phase.annotation.split('\n').length;
      const annoH = annoLines * 14 + 4;

      if (side === 'top') {
        elements.push(line(lineId, centerX, L.phaseY, [[0, 0], [0, -L.annotationLen]], { stroke: c.stroke }));
        elements.push(text(labelId, centerX - 70, L.phaseY - L.annotationLen - annoH, 140, annoH, phase.annotation, {
          fontSize: 11, color: c.stroke, textAlign: 'center', opacity: 90,
        }));
      } else {
        const botY = L.phaseY + L.phaseH;
        elements.push(line(lineId, centerX, botY, [[0, 0], [0, L.annotationLen]], { stroke: c.stroke }));
        elements.push(text(labelId, centerX - 70, botY + L.annotationLen + 5, 140, annoH, phase.annotation, {
          fontSize: 11, color: c.stroke, textAlign: 'center', opacity: 90,
        }));
      }
    }
  });

  // 底部备注
  if (config.note) {
    const noteLines = config.note.split('\n').length;
    const noteY = L.phaseY + L.phaseH + L.annotationLen + 80;
    elements.push(text('note', L.paddingLeft, noteY, 450, noteLines * 15, config.note, {
      fontSize: 11, color: '#868e96', textAlign: 'left', opacity: 50,
    }));
  }

  return wrapExcalidraw(elements);
}

module.exports = { generateTimeline };

// ─── CLI ───
if (require.main === module) {
  runGenerator('timeline', generateTimeline, c => `${c.phases.length} phases`);
}
