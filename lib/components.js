/**
 * Excalidraw 复合组件层 — Composition Engine 能力层
 *
 * 每个组件返回统一格式：
 *   { elements: [...], bounds: { x, y, w, h }, groupId: 'xxx' }
 *
 * - elements: Excalidraw 元素数组，直接 spread 进最终数组
 * - bounds: 包围盒，供调用方定位下一个组件
 * - groupId: 所有子元素共享，Excalidraw 里整组选中
 *
 * 组件分两类：
 * A) 从现有 generator 提取（titleBlock, tagBadge, card, legend, sectionHeader）
 * B) 新建（labeledArrow, titledBox, highlightGroup, stepCircle）
 */

const {
  getColor, themeColor, isDark,
  text, rect, line, arrow, ellipse, pill,
  estimateTextWidth, genGroupId,
  sCurvePoints,
} = require('./elements');

// ─────────────────────────────────────────────
// A) 从现有 generator 提取的组件
// ─────────────────────────────────────────────

/**
 * titleBlock — 居中标题 + 副标题
 *
 * 提取自：所有 12 个 generator 都在重复的标题渲染逻辑
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} centerX - 标题居中的 X 坐标
 * @param {number} y - 起始 Y 坐标
 * @param {string} title - 主标题文字
 * @param {string} [subtitle] - 副标题文字（可选）
 * @param {object} [o] - 选项
 * @param {number} [o.titleFontSize=26] - 标题字号
 * @param {number} [o.subtitleFontSize=13] - 副标题字号
 * @param {number} [o.gap=6] - 标题与副标题间距
 */
function titleBlock(id, centerX, y, title, subtitle, o = {}) {
  const gid = genGroupId(`${id}_title`);
  const elements = [];
  let curY = y;

  const titleFs = o.titleFontSize || 26;
  const subFs = o.subtitleFontSize || 13;
  const gap = o.gap || 6;

  // 主标题
  if (title) {
    const tw = estimateTextWidth(title, titleFs, 1);
    elements.push(text(`${id}_title`, centerX - tw / 2, curY, tw + 20, titleFs + 10, title, {
      fontSize: titleFs, fontFamily: 1, color: themeColor('title'), groupIds: [gid],
    }));
    curY += titleFs + 10 + gap;
  }

  // 副标题
  if (subtitle) {
    const sw = estimateTextWidth(subtitle, subFs);
    elements.push(text(`${id}_sub`, centerX - sw / 2, curY, sw + 10, subFs + 5, subtitle, {
      fontSize: subFs, color: themeColor('subtitle'), groupIds: [gid],
    }));
    curY += subFs + 5 + gap;
  }

  return {
    elements,
    bounds: { x: centerX - 200, y, w: 400, h: curY - y },
    groupId: gid,
  };
}

/**
 * tagBadge — 彩色小标签（实色背景 + 白色文字）
 *
 * 提取自：stepper.js, cardgrid.js, profile.js（重复 3 次）
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} cx - 标签居中 X 坐标
 * @param {number} y - Y 坐标
 * @param {string} label - 标签文字
 * @param {string} [color='blue'] - 颜色名
 * @param {object} [o] - 选项
 * @param {number} [o.fontSize=11] - 字号
 * @param {number} [o.h=22] - 标签高度
 * @param {number} [o.padX=10] - 水平内边距
 */
function tagBadge(id, cx, y, label, color, o = {}) {
  const gid = genGroupId(`${id}_tag`);
  const c = getColor(color || 'blue');
  const fontSize = o.fontSize || 11;
  const h = o.h || 22;
  const padX = o.padX || 10;
  const w = estimateTextWidth(label, fontSize) + padX * 2;
  const x = cx - w / 2;

  const bgId = `${id}_bg`;
  const txtId = `${id}_t`;

  const elements = [
    rect(bgId, x, y, w, h, {
      stroke: c.stroke, bg: c.stroke,
      strokeWidth: 0, roughness: 0,
      textId: txtId, groupIds: [gid],
    }),
    text(txtId, x, y + 2, w, h - 4, label, {
      fontSize, color: '#ffffff',
      textAlign: 'center', containerId: bgId, verticalAlign: 'middle',
      groupIds: [gid],
    }),
  ];

  return {
    elements,
    bounds: { x, y, w, h },
    groupId: gid,
  };
}

/**
 * card — 圆角卡片（背景 + 图标 + 标题 + 标签 + 分隔线 + 要点列表）
 *
 * 提取自：cardgrid.js, profile.js（重复 2 次）
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 左上角 X
 * @param {number} y - 左上角 Y
 * @param {number} w - 卡片宽度
 * @param {object} data - 卡片内容
 * @param {string} [data.icon] - 图标 emoji
 * @param {string} [data.title] - 标题
 * @param {string} [data.tag] - 标签文字
 * @param {string} [data.tagColor] - 标签颜色
 * @param {string[]} [data.bullets] - 要点列表
 * @param {object} [o] - 选项
 * @param {string} [o.color='blue'] - 主色
 * @param {number} [o.padX=18] - 水平内边距
 * @param {number} [o.padTop=16] - 顶部内边距
 * @param {number} [o.padBottom=16] - 底部内边距
 * @param {number} [o.headerH=30] - header 行高
 * @param {number} [o.bulletLineH=20] - 每行要点高度
 * @param {number} [o.titleFontSize=16] - 标题字号
 * @param {number} [o.bulletFontSize=12] - 要点字号
 */
function card(id, x, y, w, data, o = {}) {
  const gid = genGroupId(`${id}_card`);
  const color = o.color || data.color || 'blue';
  const c = getColor(color);
  const padX = o.padX || 18;
  const padTop = o.padTop || 16;
  const padBottom = o.padBottom || 16;
  const headerH = o.headerH || 30;
  const bulletLineH = o.bulletLineH || 20;
  const titleFs = o.titleFontSize || 16;
  const bulletFs = o.bulletFontSize || 12;

  const bullets = data.bullets || [];
  const h = padTop + headerH + 8 + bullets.length * bulletLineH + padBottom;
  const elements = [];

  // 卡片背景
  elements.push(rect(`${id}_bg`, x, y, w, h, {
    stroke: c.stroke, bg: c.bgLight || c.bg,
    strokeWidth: 1.5, opacity: 90, groupIds: [gid],
  }));

  // Header 行: icon + title + tag
  let hx = x + padX;
  const hy = y + padTop;

  if (data.icon) {
    elements.push(text(`${id}_icon`, hx, hy - 2, 24, 24, data.icon, {
      fontSize: 18, textAlign: 'left', groupIds: [gid],
    }));
    hx += 28;
  }

  if (data.title) {
    const tw = estimateTextWidth(data.title, titleFs, 1);
    elements.push(text(`${id}_title`, hx, hy + 2, tw + 5, 22, data.title, {
      fontSize: titleFs, fontFamily: 1, color: c.stroke, textAlign: 'left', groupIds: [gid],
    }));
  }

  // Tag badge（右上角）
  if (data.tag) {
    const tc = getColor(data.tagColor || color);
    const tagFs = 10;
    const tagW = estimateTextWidth(data.tag, tagFs) + 16;
    const tagH = 20;
    const tagX = x + w - padX - tagW;
    const tagBgId = `${id}_tag`;
    const tagTxtId = `${id}_tag_t`;
    elements.push(rect(tagBgId, tagX, hy + 1, tagW, tagH, {
      stroke: tc.stroke, bg: tc.stroke, strokeWidth: 0, roughness: 0,
      textId: tagTxtId, groupIds: [gid],
    }));
    elements.push(text(tagTxtId, tagX, hy + 3, tagW, 16, data.tag, {
      fontSize: tagFs, color: '#ffffff', textAlign: 'center',
      containerId: tagBgId, verticalAlign: 'middle', groupIds: [gid],
    }));
  }

  // 分隔线
  const sepY = hy + headerH + 2;
  elements.push(line(`${id}_sep`, x + padX, sepY,
    [[0, 0], [w - padX * 2, 0]], {
      stroke: c.stroke, strokeWidth: 1, opacity: 25, roughness: 0, groupIds: [gid],
    }));

  // 要点列表
  if (bullets.length) {
    const bulletsText = bullets.map(b => `\u2022 ${b}`).join('\n');
    const bulletsH = bullets.length * bulletLineH + 4;
    elements.push(text(`${id}_bullets`, x + padX, sepY + 10,
      w - padX * 2, bulletsH, bulletsText, {
        fontSize: bulletFs, color: themeColor('label'), textAlign: 'left', groupIds: [gid],
      }));
  }

  return {
    elements,
    bounds: { x, y, w, h },
    groupId: gid,
  };
}

/**
 * legend — 图例行（横排 色块 + 文字）
 *
 * 提取自：gantt.js, flowchart.js（重复 2 次）
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 起始 X
 * @param {number} y - Y 坐标
 * @param {Array<{label: string, color: string}>} items - 图例项
 * @param {object} [o] - 选项
 * @param {number} [o.itemSpacing=120] - 每项间距
 * @param {number} [o.swatchW=20] - 色块宽
 * @param {number} [o.swatchH=16] - 色块高
 * @param {number} [o.fontSize=12] - 字号
 */
function legend(id, x, y, items, o = {}) {
  const gid = genGroupId(`${id}_legend`);
  const spacing = o.itemSpacing || 120;
  const swW = o.swatchW || 20;
  const swH = o.swatchH || 16;
  const fontSize = o.fontSize || 12;
  const elements = [];

  items.forEach((item, i) => {
    const ix = x + i * spacing;
    const c = getColor(item.color);
    elements.push(rect(`${id}_sw_${i}`, ix, y, swW, swH, {
      stroke: c.stroke, bg: c.bg, strokeWidth: 1, roughness: 0, groupIds: [gid],
    }));
    elements.push(text(`${id}_lb_${i}`, ix + swW + 6, y - 1, 80, swH, item.label, {
      fontSize, color: themeColor('label'), textAlign: 'left', groupIds: [gid],
    }));
  });

  const totalW = items.length * spacing;
  return {
    elements,
    bounds: { x, y, w: totalW, h: swH },
    groupId: gid,
  };
}

/**
 * sectionHeader — 段落标题 + 装饰线
 *
 * 提取自：profile.js
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 左侧 X
 * @param {number} y - Y 坐标
 * @param {number} maxW - 最大宽度（装饰线延伸到此）
 * @param {string} title - 段落标题
 * @param {object} [o] - 选项
 * @param {number} [o.fontSize=16] - 字号
 * @param {number} [o.h=40] - 总高度
 */
function sectionHeader(id, x, y, maxW, title, o = {}) {
  const gid = genGroupId(`${id}_section`);
  const fontSize = o.fontSize || 16;
  const h = o.h || 40;
  const tw = estimateTextWidth(title, fontSize, 1);
  const elements = [];

  // 标题文字
  elements.push(text(`${id}_title`, x, y, tw + 10, 24, title, {
    fontSize, fontFamily: 1, color: themeColor('title'), textAlign: 'left', groupIds: [gid],
  }));

  // 装饰线（标题右侧延伸到 maxW）
  const lineStart = x + tw + 20;
  const lineW = maxW - lineStart;
  if (lineW > 20) {
    elements.push(line(`${id}_line`, lineStart, y + 12,
      [[0, 0], [lineW, 0]], {
        stroke: themeColor('axis'), strokeWidth: 1.5, roughness: 0, opacity: 50,
        groupIds: [gid],
      }));
  }

  return {
    elements,
    bounds: { x, y, w: maxW - x, h },
    groupId: gid,
  };
}

// ─────────────────────────────────────────────
// B) 新建的组件
// ─────────────────────────────────────────────

/**
 * labeledArrow — 箭头 + 中间文字标签
 *
 * 用户最想要的能力："箭头中间带文字"
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x1 - 起点 X
 * @param {number} y1 - 起点 Y
 * @param {number} x2 - 终点 X
 * @param {number} y2 - 终点 Y
 * @param {string} label - 标签文字
 * @param {object} [o] - 选项
 * @param {string} [o.color] - 箭头颜色（hex 或颜色名）
 * @param {number} [o.fontSize=12] - 标签字号
 * @param {string} [o.labelPosition='above'] - 标签位置：above（上方）/ center（中间）
 * @param {number} [o.strokeWidth=2] - 箭头粗细
 * @param {string} [o.startArrowhead=null] - 起点箭头
 * @param {string} [o.endArrowhead='arrow'] - 终点箭头
 */
function labeledArrow(id, x1, y1, x2, y2, label, o = {}) {
  const gid = genGroupId(`${id}_arrow`);
  const fontSize = o.fontSize || 12;
  const strokeWidth = o.strokeWidth !== undefined ? o.strokeWidth : 2;
  const position = o.labelPosition || 'above';

  // 解析颜色：支持颜色名（'blue'）和 hex（'#1971c2'）
  let strokeColor;
  if (o.color && !o.color.startsWith('#')) {
    strokeColor = getColor(o.color).stroke;
  } else {
    strokeColor = o.color || themeColor('title');
  }

  const elements = [];

  // 箭头
  elements.push(arrow(`${id}_arrow`, x1, y1,
    [[0, 0], [x2 - x1, y2 - y1]], {
      stroke: strokeColor, strokeWidth,
      startArrowhead: o.startArrowhead || null,
      endArrowhead: o.endArrowhead || 'arrow',
      groupIds: [gid],
    }));

  // 标签（在中点）
  if (label) {
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    const lw = estimateTextWidth(label, fontSize);

    // 计算偏移：above = 上方偏移，center = 正中
    let labelX = midX - lw / 2;
    let labelY = position === 'center' ? midY - fontSize / 2 : midY - fontSize - 8;

    // 如果箭头是水平的，标签放上方
    // 如果箭头是垂直的，标签放右侧
    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);
    if (dy > dx * 2) {
      // 近垂直箭头：标签放右侧
      labelX = midX + 8;
      labelY = midY - fontSize / 2;
    }

    elements.push(text(`${id}_label`, labelX, labelY, lw + 10, fontSize + 6, label, {
      fontSize, color: strokeColor, textAlign: 'center', groupIds: [gid],
    }));
  }

  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  return {
    elements,
    bounds: { x: minX, y: minY, w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) },
    groupId: gid,
  };
}

/**
 * titledBox — 带标题栏的容器
 *
 * 架构图核心零件：外框 + 标题区 + 分隔线 + 内容区
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 左上角 X
 * @param {number} y - 左上角 Y
 * @param {number} w - 总宽度
 * @param {number} h - 总高度
 * @param {string} title - 标题文字
 * @param {object} [o] - 选项
 * @param {string} [o.color='blue'] - 主色
 * @param {number} [o.titleH=36] - 标题栏高度
 * @param {string} [o.strokeStyle='solid'] - 边框样式
 * @param {number} [o.strokeWidth=2] - 边框粗细
 * @param {number} [o.titleFontSize=14] - 标题字号
 */
function titledBox(id, x, y, w, h, title, o = {}) {
  const gid = genGroupId(`${id}_box`);
  const color = o.color || 'blue';
  const c = getColor(color);
  const titleH = o.titleH || 36;
  const titleFs = o.titleFontSize || 14;
  const strokeStyle = o.strokeStyle || 'solid';
  const strokeWidth = o.strokeWidth !== undefined ? o.strokeWidth : 2;
  const elements = [];

  // 外框
  elements.push(rect(`${id}_outer`, x, y, w, h, {
    stroke: c.stroke, bg: c.bgLight || c.bg,
    strokeWidth, strokeStyle, opacity: 40, groupIds: [gid],
  }));

  // 标题栏背景（比外框颜色深一点）
  elements.push(rect(`${id}_titlebar`, x, y, w, titleH, {
    stroke: 'transparent', bg: c.bg,
    strokeWidth: 0, roughness: 0, opacity: 60, groupIds: [gid],
  }));

  // 标题文字
  elements.push(text(`${id}_title`, x + 12, y + titleH / 2 - titleFs / 2, w - 24, titleFs + 4, title, {
    fontSize: titleFs, fontFamily: 1, color: c.stroke,
    textAlign: 'left', groupIds: [gid],
  }));

  // 分隔线
  elements.push(line(`${id}_div`, x, y + titleH,
    [[0, 0], [w, 0]], {
      stroke: c.stroke, strokeWidth: 1, roughness: 0, opacity: 40, groupIds: [gid],
    }));

  return {
    elements,
    bounds: { x, y, w, h, innerY: y + titleH },
    groupId: gid,
  };
}

/**
 * highlightGroup — 高亮框（透明背景 + 粗彩色边框）
 *
 * 用于圈选一组元素（如用户截图中的红框）
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 左上角 X
 * @param {number} y - 左上角 Y
 * @param {number} w - 宽度
 * @param {number} h - 高度
 * @param {object} [o] - 选项
 * @param {string} [o.color='red'] - 颜色名
 * @param {number} [o.strokeWidth=3] - 边框粗细
 * @param {number} [o.padding=8] - 内边距（实际框比传入尺寸大 padding*2）
 * @param {string} [o.strokeStyle='solid'] - 边框样式
 */
function highlightGroup(id, x, y, w, h, o = {}) {
  const gid = genGroupId(`${id}_hl`);
  const color = o.color || 'red';
  const c = getColor(color);
  const strokeWidth = o.strokeWidth || 3;
  const pad = o.padding || 8;
  const strokeStyle = o.strokeStyle || 'solid';

  const rx = x - pad;
  const ry = y - pad;
  const rw = w + pad * 2;
  const rh = h + pad * 2;

  const elements = [
    rect(`${id}_frame`, rx, ry, rw, rh, {
      stroke: c.stroke, bg: 'transparent',
      strokeWidth, strokeStyle, roughness: 0, opacity: 80,
      groupIds: [gid],
    }),
  ];

  return {
    elements,
    bounds: { x: rx, y: ry, w: rw, h: rh },
    groupId: gid,
  };
}

/**
 * stepCircle — 步骤圆圈 + 居中编号/图标
 *
 * 提取自：stepper.js, profile.js（重复 2 次）
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} cx - 圆心 X
 * @param {number} cy - 圆心 Y
 * @param {number} r - 半径
 * @param {string|number} label - 圆内文字（数字或 emoji）
 * @param {object} [o] - 选项
 * @param {string} [o.color='blue'] - 颜色名
 * @param {boolean} [o.isPending=false] - 是否为 pending 状态（outline 而非实心）
 * @param {number} [o.fontSize=24] - 字号
 */
function stepCircle(id, cx, cy, r, label, o = {}) {
  const gid = genGroupId(`${id}_step`);
  const color = o.color || 'blue';
  const c = getColor(color);
  const isPending = o.isPending || false;
  const fontSize = o.fontSize || 24;
  const elements = [];

  const circleId = `${id}_circle`;
  const labelId = `${id}_label`;
  const labelStr = String(label);

  if (isPending) {
    // Outline 空心圆
    elements.push(ellipse(circleId, cx - r, cy - r, r * 2, r * 2, {
      stroke: themeColor('axis'),
      bg: isDark() ? themeColor('bg') : '#ffffff',
      strokeWidth: 2, textId: labelId, groupIds: [gid],
    }));
  } else {
    // 实心填充圆
    elements.push(ellipse(circleId, cx - r, cy - r, r * 2, r * 2, {
      stroke: c.stroke, bg: c.stroke,
      strokeWidth: 2, textId: labelId, groupIds: [gid],
    }));
  }

  // 居中文字
  const isEmoji = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u.test(labelStr);
  const actualFs = isEmoji ? Math.floor(fontSize * 0.9) : fontSize;
  const labelColor = isPending ? themeColor('muted') : '#ffffff';
  const lw = isEmoji ? actualFs + 4 : estimateTextWidth(labelStr, actualFs, 1);

  const textH = Math.round(actualFs * 1.25);
  elements.push(text(labelId, cx - lw / 2, cy - textH / 2, lw + 4, textH, labelStr, {
    fontSize: actualFs, fontFamily: 1, color: labelColor,
    textAlign: 'center', containerId: circleId, verticalAlign: 'middle',
    groupIds: [gid],
  }));

  return {
    elements,
    bounds: { x: cx - r, y: cy - r, w: r * 2, h: r * 2 },
    groupId: gid,
  };
}

/**
 * cylinder — 数据库/存储圆柱体
 *
 * 由 rect（柱体）+ 2 个 ellipse（顶部+底部椭圆）组合而成
 * 顶部椭圆覆盖在 rect 上方，底部椭圆半隐藏在 rect 下方
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 左上角 X
 * @param {number} y - 左上角 Y
 * @param {number} w - 宽度
 * @param {number} h - 总高度（含椭圆）
 * @param {string} [label] - 标签文字
 * @param {object} [o] - 选项
 * @param {string} [o.color='blue'] - 颜色名
 * @param {number} [o.ellipseH=20] - 椭圆高度（越大越"圆柱"感）
 * @param {number} [o.fontSize=13] - 标签字号
 */
function cylinder(id, x, y, w, h, label, o = {}) {
  const gid = genGroupId(`${id}_cyl`);
  const color = o.color || 'blue';
  const c = getColor(color);
  const eH = o.ellipseH || Math.min(24, h * 0.2); // 椭圆高度
  const fontSize = o.fontSize || 13;
  const elements = [];

  const bodyY = y + eH / 2;
  const bodyH = h - eH;

  // 柱体（rect，无圆角）
  elements.push(rect(`${id}_body`, x, bodyY, w, bodyH, {
    stroke: c.stroke, bg: c.bgLight || c.bg,
    strokeWidth: 2, roughness: 0,
    roundness: null, // 直角
    groupIds: [gid],
  }));

  // 底部椭圆（半隐藏在 rect 下方，先画 = 在底层）
  elements.push(ellipse(`${id}_bot`, x, bodyY + bodyH - eH / 2, w, eH, {
    stroke: c.stroke, bg: c.bgLight || c.bg,
    strokeWidth: 2, groupIds: [gid],
  }));

  // 顶部椭圆（覆盖在 rect 上方，后画 = 在顶层）
  elements.push(ellipse(`${id}_top`, x, y, w, eH, {
    stroke: c.stroke, bg: c.bg,
    strokeWidth: 2, groupIds: [gid],
  }));

  // 标签文字（居中在柱体中部）
  if (label) {
    const lw = estimateTextWidth(label, fontSize, 1);
    const labelY = bodyY + bodyH / 2 - fontSize / 2 + eH / 4;
    elements.push(text(`${id}_label`, x + w / 2 - lw / 2, labelY, lw + 10, fontSize + 6, label, {
      fontSize, fontFamily: 1, color: c.stroke,
      textAlign: 'center', groupIds: [gid],
    }));
  }

  return {
    elements,
    bounds: { x, y, w, h },
    groupId: gid,
  };
}

/**
 * cloud — 云朵形状
 *
 * 由多个重叠 ellipse 组成的云朵轮廓，适合表示云服务/外部系统
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 包围盒左上角 X
 * @param {number} y - 包围盒左上角 Y
 * @param {number} w - 包围盒宽度
 * @param {number} h - 包围盒高度
 * @param {string} [label] - 标签文字
 * @param {object} [o] - 选项
 * @param {string} [o.color='blue'] - 颜色名
 * @param {number} [o.fontSize=13] - 标签字号
 */
function cloud(id, x, y, w, h, label, o = {}) {
  const gid = genGroupId(`${id}_cloud`);
  const color = o.color || 'blue';
  const c = getColor(color);
  const fontSize = o.fontSize || 13;
  const elements = [];

  // 云朵由 5 个重叠椭圆组成
  // 底座（最大的横向椭圆）
  const baseW = w * 0.85;
  const baseH = h * 0.5;
  const baseX = x + (w - baseW) / 2;
  const baseY = y + h * 0.35;
  elements.push(ellipse(`${id}_base`, baseX, baseY, baseW, baseH, {
    stroke: c.stroke, bg: c.bgLight || c.bg, strokeWidth: 2, groupIds: [gid],
  }));

  // 左上隆起
  const lumpW = w * 0.45;
  const lumpH = h * 0.5;
  elements.push(ellipse(`${id}_l`, x, y + h * 0.15, lumpW, lumpH, {
    stroke: c.stroke, bg: c.bgLight || c.bg, strokeWidth: 2, groupIds: [gid],
  }));

  // 右上隆起
  elements.push(ellipse(`${id}_r`, x + w * 0.5, y + h * 0.1, lumpW, lumpH, {
    stroke: c.stroke, bg: c.bgLight || c.bg, strokeWidth: 2, groupIds: [gid],
  }));

  // 顶部隆起（最高点）
  const topW = w * 0.4;
  const topH = h * 0.45;
  elements.push(ellipse(`${id}_top`, x + (w - topW) / 2, y, topW, topH, {
    stroke: c.stroke, bg: c.bgLight || c.bg, strokeWidth: 2, groupIds: [gid],
  }));

  // 中间填充（盖住内部线条）
  elements.push(ellipse(`${id}_fill`, x + w * 0.15, y + h * 0.2, w * 0.7, h * 0.45, {
    stroke: 'transparent', bg: c.bgLight || c.bg,
    strokeWidth: 0, groupIds: [gid],
  }));

  // 标签（支持多行）
  if (label) {
    const lines = label.split('\n');
    const lineH = Math.ceil(fontSize * 1.25);
    const totalH = lines.length * lineH;
    const lw = Math.max(...lines.map(l => estimateTextWidth(l, fontSize, 1)));
    elements.push(text(`${id}_label`, x + w / 2 - lw / 2, y + h / 2 - totalH / 2 + 4, lw + 10, totalH + 6, label, {
      fontSize, fontFamily: 1, color: c.stroke,
      textAlign: 'center', groupIds: [gid],
    }));
  }

  return {
    elements,
    bounds: { x, y, w, h },
    groupId: gid,
  };
}

// ─────────────────────────────────────────────
// D) 连接线家族
// ─────────────────────────────────────────────

/**
 * elbowConnector — 直角折线连接 + 标签
 *
 * 自动路由：水平差 > 垂直差 → H-V-H，否则 V-H-V
 *
 *   A ──────┐
 *           │  label
 *           └──────→ B
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x1 - 起点 X
 * @param {number} y1 - 起点 Y
 * @param {number} x2 - 终点 X
 * @param {number} y2 - 终点 Y
 * @param {object} [o] - 选项
 * @param {string} [o.label] - 标签文字
 * @param {string} [o.color] - 颜色（颜色名或 hex）
 * @param {number} [o.strokeWidth=2] - 线宽
 * @param {string} [o.route='auto'] - 路由：'auto'|'hvh'|'vhv'
 * @param {string} [o.endArrowhead='arrow'] - 终点箭头
 */
function elbowConnector(id, x1, y1, x2, y2, o = {}) {
  const gid = genGroupId(`${id}_elbow`);
  const strokeWidth = o.strokeWidth !== undefined ? o.strokeWidth : 2;
  const fontSize = o.fontSize || 12;

  let strokeColor;
  if (o.color && !o.color.startsWith('#')) {
    strokeColor = getColor(o.color).stroke;
  } else {
    strokeColor = o.color || themeColor('title');
  }

  const dx = x2 - x1;
  const dy = y2 - y1;
  const route = o.route || 'auto';
  const useHVH = route === 'hvh' || (route === 'auto' && Math.abs(dx) >= Math.abs(dy));

  let pts;
  if (useHVH) {
    // 水平→垂直→水平
    const midX = dx / 2;
    pts = [[0, 0], [midX, 0], [midX, dy], [dx, dy]];
  } else {
    // 垂直→水平→垂直
    const midY = dy / 2;
    pts = [[0, 0], [0, midY], [dx, midY], [dx, dy]];
  }

  const elements = [];

  elements.push(arrow(`${id}_line`, x1, y1, pts, {
    stroke: strokeColor, strokeWidth, roughness: 0,
    endArrowhead: o.endArrowhead || 'arrow',
    startArrowhead: o.startArrowhead || null,
    groupIds: [gid],
  }));

  // 标签放在中间段
  if (o.label) {
    const lw = estimateTextWidth(o.label, fontSize);
    let lx, ly;
    if (useHVH) {
      // 中间是垂直段 → 标签放右侧
      lx = x1 + dx / 2 + 8;
      ly = y1 + dy / 2 - fontSize / 2;
    } else {
      // 中间是水平段 → 标签放上方
      lx = x1 + dx / 2 - lw / 2;
      ly = y1 + dy / 2 - fontSize - 6;
    }
    elements.push(text(`${id}_label`, lx, ly, lw + 10, fontSize + 6, o.label, {
      fontSize, color: strokeColor, textAlign: 'center', groupIds: [gid],
    }));
  }

  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  return {
    elements,
    bounds: { x: minX, y: minY, w: Math.abs(dx), h: Math.abs(dy) },
    groupId: gid,
  };
}

/**
 * curvedArrow — S 形曲线箭头 + 标签
 *
 * 基于三次贝塞尔采样的平滑连线，适合数据流、依赖关系
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x1 - 起点 X
 * @param {number} y1 - 起点 Y
 * @param {number} x2 - 终点 X
 * @param {number} y2 - 终点 Y
 * @param {object} [o] - 选项
 * @param {string} [o.label] - 标签文字
 * @param {string} [o.color] - 颜色（颜色名或 hex）
 * @param {number} [o.strokeWidth=2] - 线宽
 * @param {number} [o.steps=12] - 采样精度
 * @param {string} [o.endArrowhead='arrow'] - 终点箭头
 */
function curvedArrow(id, x1, y1, x2, y2, o = {}) {
  const gid = genGroupId(`${id}_curve`);
  const strokeWidth = o.strokeWidth !== undefined ? o.strokeWidth : 2;
  const steps = o.steps || 12;
  const fontSize = o.fontSize || 12;

  let strokeColor;
  if (o.color && !o.color.startsWith('#')) {
    strokeColor = getColor(o.color).stroke;
  } else {
    strokeColor = o.color || themeColor('title');
  }

  const pts = sCurvePoints(x1, y1, x2, y2, steps);
  const elements = [];

  elements.push(arrow(`${id}_arrow`, x1, y1, pts, {
    stroke: strokeColor, strokeWidth, roughness: 0,
    endArrowhead: o.endArrowhead || 'arrow',
    startArrowhead: o.startArrowhead || null,
    groupIds: [gid],
  }));

  // 标签在曲线中点上方
  if (o.label) {
    const lw = estimateTextWidth(o.label, fontSize);
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    elements.push(text(`${id}_label`, midX - lw / 2, midY - fontSize - 8, lw + 10, fontSize + 6, o.label, {
      fontSize, color: strokeColor, textAlign: 'center', groupIds: [gid],
    }));
  }

  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  return {
    elements,
    bounds: { x: minX, y: minY, w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) },
    groupId: gid,
  };
}

// ─────────────────────────────────────────────
// E) 分组/边界
// ─────────────────────────────────────────────

/**
 * dashedBoundary — 虚线分组框
 *
 * 圈一组节点表示"同属一个模块"。
 * 与 highlightGroup 的区别：HL=强调（粗线鲜色无标签），boundary=分组（虚线浅色有标签）
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 左上角 X
 * @param {number} y - 左上角 Y
 * @param {number} w - 宽度
 * @param {number} h - 高度
 * @param {object} [o] - 选项
 * @param {string} [o.label] - 左上角标签
 * @param {string} [o.color='gray'] - 颜色名
 * @param {number} [o.strokeWidth=1.5] - 边框粗细
 * @param {number} [o.opacity=50] - 透明度
 * @param {number} [o.padding=0] - 额外内边距
 */
function dashedBoundary(id, x, y, w, h, o = {}) {
  const gid = genGroupId(`${id}_boundary`);
  const color = o.color || 'gray';
  const c = getColor(color);
  const strokeWidth = o.strokeWidth !== undefined ? o.strokeWidth : 1.5;
  const opacity = o.opacity !== undefined ? o.opacity : 50;
  const pad = o.padding || 0;
  const elements = [];

  const rx = x - pad;
  const ry = y - pad;
  const rw = w + pad * 2;
  const rh = h + pad * 2;

  elements.push(rect(`${id}_frame`, rx, ry, rw, rh, {
    stroke: c.stroke, bg: c.bgLight || c.bg,
    strokeWidth, strokeStyle: 'dashed', roughness: 0,
    opacity, groupIds: [gid],
  }));

  if (o.label) {
    const fontSize = o.labelFontSize || 11;
    const lw = estimateTextWidth(o.label, fontSize);
    elements.push(text(`${id}_label`, rx + 8, ry - fontSize - 4, lw + 6, fontSize + 4, o.label, {
      fontSize, color: c.stroke, textAlign: 'left', opacity: 70, groupIds: [gid],
    }));
  }

  return {
    elements,
    bounds: { x: rx, y: ry, w: rw, h: rh },
    groupId: gid,
  };
}

/**
 * nodeGroup — 标题 + 虚线框 + 内容区
 *
 * 架构图的子系统分组，dashedBoundary 高级封装
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 左上角 X
 * @param {number} y - 左上角 Y
 * @param {number} w - 总宽度
 * @param {number} h - 总高度
 * @param {string} title - 分组标题
 * @param {object} [o] - 选项
 * @param {string} [o.color='blue'] - 颜色名
 * @param {number} [o.titleH=28] - 标题栏高度
 * @param {number} [o.titleFontSize=13] - 标题字号
 * @param {number} [o.padding=10] - 内容区内边距
 */
function nodeGroup(id, x, y, w, h, title, o = {}) {
  const gid = genGroupId(`${id}_group`);
  const color = o.color || 'blue';
  const c = getColor(color);
  const titleH = o.titleH || 28;
  const titleFs = o.titleFontSize || 13;
  const pad = o.padding || 10;
  const elements = [];

  // 虚线外框
  elements.push(rect(`${id}_frame`, x, y, w, h, {
    stroke: c.stroke, bg: c.bgLight || c.bg,
    strokeWidth: 1.5, strokeStyle: 'dashed', roughness: 0,
    opacity: 40, groupIds: [gid],
  }));

  // 标题（左上角）
  const tw = estimateTextWidth(title, titleFs, 1);
  elements.push(text(`${id}_title`, x + pad, y + 4, tw + 8, titleH - 4, title, {
    fontSize: titleFs, fontFamily: 1, color: c.stroke,
    textAlign: 'left', groupIds: [gid],
  }));

  // 标题下分隔线
  elements.push(line(`${id}_sep`, x + pad, y + titleH,
    [[0, 0], [w - pad * 2, 0]], {
      stroke: c.stroke, strokeWidth: 1, roughness: 0, opacity: 25, groupIds: [gid],
    }));

  return {
    elements,
    bounds: {
      x, y, w, h,
      innerX: x + pad,
      innerY: y + titleH + 6,
      innerW: w - pad * 2,
      innerH: h - titleH - 6 - pad,
    },
    groupId: gid,
  };
}

// ─────────────────────────────────────────────
// F) 更多组件
// ─────────────────────────────────────────────

/**
 * statusBadge — 状态徽章
 *
 * 看板/进度追踪场景的状态标记
 * 预设状态：done(green ✓), wip(blue ◐), pending(gray ○), blocked(red ✗)
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 左上角 X
 * @param {number} y - Y 坐标
 * @param {string} status - 状态名或自定义文字
 * @param {object} [o] - 选项
 * @param {string} [o.icon] - 自定义图标（覆盖预设）
 * @param {string} [o.color] - 自定义颜色（覆盖预设）
 * @param {number} [o.fontSize=12] - 字号
 */
function statusBadge(id, x, y, status, o = {}) {
  const gid = genGroupId(`${id}_status`);
  const PRESETS = {
    done:    { icon: '✓', color: 'green' },
    wip:     { icon: '◐', color: 'blue' },
    pending: { icon: '○', color: 'gray' },
    blocked: { icon: '✗', color: 'red' },
  };
  const preset = PRESETS[status] || {};
  const icon = o.icon || preset.icon || '●';
  const color = o.color || preset.color || 'gray';
  const label = preset.icon ? status : status; // 显示文字
  const c = getColor(color);
  const fontSize = o.fontSize || 12;

  const displayText = `${icon} ${label}`;
  const tw = estimateTextWidth(displayText, fontSize, 1);
  const padX = 10;
  const h = fontSize + 12;
  const w = tw + padX * 2;

  const bgId = `${id}_bg`;
  const txtId = `${id}_t`;

  const elements = [
    pill(bgId, x, y, w, h, {
      stroke: c.stroke, bg: c.bgLight || c.bg,
      strokeWidth: 1, roughness: 0, groupIds: [gid],
    }),
    text(txtId, x + padX, y + 4, tw + 4, fontSize + 4, displayText, {
      fontSize, fontFamily: 1, color: c.stroke,
      textAlign: 'left', groupIds: [gid],
    }),
  ];

  return {
    elements,
    bounds: { x, y, w, h },
    groupId: gid,
  };
}

/**
 * imagePlaceholder — 图片占位框
 *
 * 线框图/设计稿中的图片区域：矩形 + 对角线交叉 + 尺寸文字
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 左上角 X
 * @param {number} y - 左上角 Y
 * @param {number} w - 宽度
 * @param {number} h - 高度
 * @param {object} [o] - 选项
 * @param {string} [o.label] - 自定义标签（默认 "{w}×{h}"）
 * @param {string} [o.color='gray'] - 颜色名
 */
function imagePlaceholder(id, x, y, w, h, o = {}) {
  const gid = genGroupId(`${id}_img`);
  const color = o.color || 'gray';
  const c = getColor(color);
  const label = o.label || `${w}×${h}`;
  const fontSize = 13;
  const elements = [];

  // 外框
  elements.push(rect(`${id}_frame`, x, y, w, h, {
    stroke: c.stroke, bg: c.bgLight || c.bg,
    strokeWidth: 1.5, roughness: 0, opacity: 60, groupIds: [gid],
  }));

  // 对角线 1: 左上 → 右下
  elements.push(line(`${id}_d1`, x, y,
    [[0, 0], [w, h]], {
      stroke: c.stroke, strokeWidth: 1, roughness: 0, opacity: 30, groupIds: [gid],
    }));

  // 对角线 2: 右上 → 左下
  elements.push(line(`${id}_d2`, x + w, y,
    [[0, 0], [-w, h]], {
      stroke: c.stroke, strokeWidth: 1, roughness: 0, opacity: 30, groupIds: [gid],
    }));

  // 居中文字
  const lw = estimateTextWidth(label, fontSize);
  elements.push(text(`${id}_label`, x + w / 2 - lw / 2, y + h / 2 - fontSize / 2, lw + 10, fontSize + 6, label, {
    fontSize, color: c.stroke, textAlign: 'center', opacity: 70, groupIds: [gid],
  }));

  return {
    elements,
    bounds: { x, y, w, h },
    groupId: gid,
  };
}

// ─────────────────────────────────────────────
// G) 时间图表装饰组件（从 gantt.js 原子化提取）
//
// 原子化原则：
//   Layer 0 原子: rect, text, line, ellipse (elements.js)
//   Layer 1 组件: 几个原子的固定组合，参数控制变体（本层）
//   Layer 2 区域: 多个组件组合成一个区域（由调用方编排）
//
// 渲染层级（底→顶）：
//   backgrounds → grid/axis → content bars → overlays
// ─────────────────────────────────────────────

/**
 * columnMarker — 列标记（竖虚线 + 可选顶部圆点 + 标签 + 可选描述）
 *
 * 提取自：gantt.js renderColumns() + renderColumnLines()
 * 用户洞察："虚线加圆圈就是一个组件，顶部带圆圈通过变量控制"
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 竖线 X 坐标
 * @param {number} topY - 顶部 Y
 * @param {number} bottomY - 底部 Y
 * @param {string} label - 标签文字
 * @param {object} [o] - 选项
 * @param {boolean} [o.dot=true] - 是否显示顶部圆点
 * @param {number} [o.dotSize=6] - 圆点尺寸
 * @param {string} [o.desc] - 描述文字（圆点下方）
 * @param {string} [o.labelAlign='center'] - 标签对齐：'center' | 'right'
 * @param {number} [o.labelFontSize=14] - 标签字号
 * @param {number} [o.descFontSize=11] - 描述字号
 * @param {string} [o.lineColor] - 竖线颜色（默认 themeColor-based）
 * @param {number} [o.lineOpacity=50] - 竖线透明度
 */
function columnMarker(id, x, topY, bottomY, label, o = {}) {
  const gid = genGroupId(`${id}_colmark`);
  const dot = o.dot !== false;
  const dotSize = o.dotSize || 6;
  const align = o.labelAlign || 'center';
  const labelFs = o.labelFontSize || 14;
  const descFs = o.descFontSize || 11;
  const lineColor = o.lineColor || (isDark() ? '#555' : '#c0c0c0');
  const lineOpacity = o.lineOpacity !== undefined ? o.lineOpacity : 50;
  const elements = [];

  // 顶部圆点（可选）
  if (dot) {
    elements.push(ellipse(`${id}_dot`, x - dotSize / 2, topY - 2, dotSize, dotSize, {
      stroke: themeColor('colDot'), bg: themeColor('colDot'), groupIds: [gid],
    }));
  }

  // 竖虚线
  const lineTopY = dot ? topY + dotSize + 2 : topY;
  elements.push(line(`${id}_vline`, x, lineTopY,
    [[0, 0], [0, bottomY - lineTopY]], {
      stroke: lineColor, strokeWidth: 1, strokeStyle: 'dashed',
      roughness: 0, opacity: lineOpacity, groupIds: [gid],
    }));

  // 标签
  if (label) {
    if (align === 'right') {
      // 右对齐模式（complex gantt 的 columnLabelAlign: 'right'）
      const labelColor = isDark() ? '#d0d8e0' : '#333';
      elements.push(text(`${id}_label`, x + 8, topY + 14, 80, 28, label, {
        fontSize: 22, fontFamily: 3, color: labelColor, textAlign: 'left', groupIds: [gid],
      }));
    } else {
      // 居中模式
      const lw = estimateTextWidth(label, labelFs);
      elements.push(text(`${id}_label`, x - lw / 2 - 5, topY + (dot ? 8 : -20), lw + 10, 20, label, {
        fontSize: labelFs, color: themeColor('muted'), textAlign: 'center', groupIds: [gid],
      }));
    }
  }

  // 描述（可选）
  if (o.desc) {
    const dw = estimateTextWidth(o.desc, descFs) + 10;
    if (align === 'right') {
      const descColor = isDark() ? '#708090' : '#999';
      elements.push(text(`${id}_desc`, x + 8, topY + 40, dw, 16, o.desc, {
        fontSize: descFs, fontFamily: 3, color: descColor, textAlign: 'left', groupIds: [gid],
      }));
    } else {
      elements.push(text(`${id}_desc`, x - dw / 2, topY + (dot ? 28 : 2), dw, 14, o.desc, {
        fontSize: descFs, color: themeColor('muted'), textAlign: 'center', groupIds: [gid],
      }));
    }
  }

  return {
    elements,
    bounds: { x: x - 40, y: topY - 4, w: 80, h: bottomY - topY + 8 },
    groupId: gid,
  };
}

/**
 * timeBar — 甘特条（rect + 内嵌文字 + 可选日期标注 + 可选顶部注释）
 *
 * 提取自：gantt.js renderBar()
 * 原子组合：rect(body) + text(label, contained) + text?(startLabel) + text?(endLabel) + text?(annotation)
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - 左上角 X
 * @param {number} y - 左上角 Y
 * @param {number} w - 宽度
 * @param {number} h - 高度
 * @param {string} label - bar 内文字
 * @param {object} [o] - 选项
 * @param {string} [o.color='active'] - 颜色名
 * @param {string} [o.startLabel] - 起始日期标注
 * @param {string} [o.endLabel] - 结束日期标注
 * @param {string} [o.shortName] - 缩写名（bar 太短时显示缩写，全名放注释）
 * @param {boolean} [o.done=false] - 已完成状态（追加 ✓）
 * @param {boolean} [o.isSub=false] - 子任务样式（更浅色、半透明）
 * @param {number} [o.fontSize=14] - 字号
 * @param {number} [o.dateFontSize=10] - 日期标注字号
 */
function timeBar(id, x, y, w, h, label, o = {}) {
  const gid = genGroupId(`${id}_tbar`);
  const colorName = o.color || 'active';
  const c = getColor(colorName);
  const isSub = o.isSub || false;
  const fontSize = o.fontSize || 14;
  const dateFontSize = o.dateFontSize || 10;
  const elements = [];

  const barW = Math.max(w, 20);
  const fullLabel = o.done ? `${label}  \u2713` : label;
  const availW = barW - 10;

  // 选择显示文字（shortName 逻辑）
  let displayLabel = fullLabel;
  let displayFs = fontSize;
  const estW = estimateTextWidth(fullLabel, fontSize) * 0.62;
  if (estW > availW && o.shortName) {
    displayLabel = o.shortName;
  }
  // 自适应缩小字号
  const displayEstW = estimateTextWidth(displayLabel, displayFs) * 0.62;
  if (displayEstW > availW && displayFs > 9) {
    displayFs = Math.max(9, Math.floor(availW / (displayLabel.length * 0.62)));
  }

  // Bar body
  const barBg = isSub ? (c.bgLight || c.bg) : c.bg;
  const barStroke = isSub ? (c.bgLight ? c.bg : c.stroke) : c.stroke;
  const txtId = `${id}_t`;
  elements.push(rect(`${id}_bar`, x, y, barW, h, {
    stroke: barStroke, bg: barBg, textId: txtId,
    opacity: isSub ? 75 : 100, groupIds: [gid],
  }));
  elements.push(text(txtId, x + 5, y + h / 2 - 8, availW, 16, displayLabel, {
    fontSize: displayFs, color: c.text, containerId: `${id}_bar`,
    textAlign: 'center', verticalAlign: 'middle', groupIds: [gid],
  }));

  // shortName 注释（bar 上方）
  if (o.shortName && displayLabel === o.shortName) {
    const annoFs = 8;
    const annoW = estimateTextWidth(fullLabel, annoFs) + 10;
    elements.push(text(`${id}_anno`, x, y - 14, annoW, 12, fullLabel, {
      fontSize: annoFs, color: themeColor('muted'), textAlign: 'left', groupIds: [gid],
    }));
  }

  // 日期标注（bar 下方）
  if (o.startLabel || o.endLabel) {
    const timeY = y + h + 2;
    const charW = dateFontSize * 0.7;
    const timeColor = themeColor('muted');
    const startW = o.startLabel ? o.startLabel.length * charW + 4 : 0;
    const endW = o.endLabel ? o.endLabel.length * charW + 4 : 0;

    // 短 bar：两标注放不下时合并
    if (o.startLabel && o.endLabel && startW + endW + 4 > barW) {
      const merged = `${o.startLabel}-${o.endLabel}`;
      const mw = merged.length * charW + 4;
      elements.push(text(`${id}_tm`, x + (barW - mw) / 2, timeY, mw, 14, merged, {
        fontSize: dateFontSize, color: timeColor, textAlign: 'center', groupIds: [gid],
      }));
    } else {
      if (o.startLabel) {
        elements.push(text(`${id}_ts`, x, timeY, startW, 14, o.startLabel, {
          fontSize: dateFontSize, color: timeColor, textAlign: 'left', groupIds: [gid],
        }));
      }
      if (o.endLabel) {
        elements.push(text(`${id}_te`, x + barW - endW, timeY, endW, 14, o.endLabel, {
          fontSize: dateFontSize, color: timeColor, textAlign: 'right', groupIds: [gid],
        }));
      }
    }
  }

  return {
    elements,
    bounds: { x, y, w: barW, h },
    groupId: gid,
  };
}

/**
 * todayMarker — 今日标记线（竖虚线 + "Today" 标签）
 *
 * 提取自：gantt.js renderToday()
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - X 坐标
 * @param {number} topY - 顶部 Y
 * @param {number} bottomY - 底部 Y
 * @param {object} [o] - 选项
 * @param {string} [o.label='Today'] - 标签文字
 */
function todayMarker(id, x, topY, bottomY, o = {}) {
  const gid = genGroupId(`${id}_today`);
  const label = o.label || 'Today';
  const elements = [];

  elements.push(line(`${id}_line`, x, topY,
    [[0, 0], [0, bottomY - topY]], {
      stroke: themeColor('todayLine'), strokeWidth: 2, strokeStyle: 'dashed', groupIds: [gid],
    }));
  elements.push(text(`${id}_lbl`, x - 22, bottomY + 5, 44, 16, label, {
    fontSize: 12, color: themeColor('todayText'), groupIds: [gid],
  }));

  return {
    elements,
    bounds: { x: x - 22, y: topY, w: 44, h: bottomY - topY + 21 },
    groupId: gid,
  };
}

/**
 * rowStripe — 行交替背景条
 *
 * 提取自：gantt.js renderGroupBackgrounds()
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - X 坐标
 * @param {number} y - Y 坐标
 * @param {number} w - 宽度
 * @param {number} h - 高度
 * @param {object} [o] - 选项
 * @param {string} [o.color] - 背景色（默认主题交替色）
 * @param {number} [o.opacity=40] - 透明度
 * @param {boolean} [o.even=true] - 偶数行 (true) / 奇数行 (false)
 */
function rowStripe(id, x, y, w, h, o = {}) {
  const even = o.even !== false;
  const bgColor = o.color || (even ? themeColor('groupBgEven') : themeColor('groupBgOdd'));
  const opacity = o.opacity !== undefined ? o.opacity : 40;

  const elements = [
    rect(`${id}_bg`, x, y, w, h, {
      stroke: 'transparent', bg: bgColor, strokeWidth: 0,
      roughness: 0, opacity,
    }),
  ];

  return {
    elements,
    bounds: { x, y, w, h },
    groupId: null, // 背景不分组
  };
}

/**
 * phaseBar — 阶段条（虚线边框 rect + 内嵌文字）
 *
 * 提取自：gantt.js renderPhases()
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x - X 坐标
 * @param {number} y - Y 坐标
 * @param {number} w - 宽度
 * @param {number} h - 高度
 * @param {string} name - 阶段名
 * @param {object} [o] - 选项
 * @param {string} [o.color='blue'] - 颜色名
 * @param {number} [o.fontSize=14] - 字号
 * @param {number} [o.opacity=50] - 透明度
 */
function phaseBar(id, x, y, w, h, name, o = {}) {
  const gid = genGroupId(`${id}_phase`);
  const c = getColor(o.color || 'blue');
  const fontSize = o.fontSize || 14;
  const opacity = o.opacity !== undefined ? o.opacity : 50;
  const txtId = `${id}_t`;

  const elements = [
    rect(`${id}_bar`, x, y, Math.max(w, 40), h, {
      stroke: c.stroke, bg: c.bg, strokeStyle: 'dashed', strokeWidth: 2,
      opacity, textId: txtId, groupIds: [gid],
    }),
    text(txtId, x + 10, y + h / 2 - 8, Math.max(w, 40) - 20, 16, name, {
      fontSize, fontFamily: 1, color: c.text || c.stroke,
      containerId: `${id}_bar`, textAlign: 'center', verticalAlign: 'middle',
      groupIds: [gid],
    }),
  ];

  return {
    elements,
    bounds: { x, y, w: Math.max(w, 40), h },
    groupId: gid,
  };
}

/**
 * weeklyGrid — 周网格线（月份间 N 等分竖虚线）
 *
 * 提取自：gantt.js renderColumnLines() weeklyGrid 逻辑
 *
 * @param {string} id - 元素 ID 前缀
 * @param {number} x1 - 左边界列 X
 * @param {number} x2 - 右边界列 X
 * @param {number} topY - 顶部 Y
 * @param {number} bottomY - 底部 Y
 * @param {object} [o] - 选项
 * @param {number} [o.divisions=4] - 等分数（3 条线 = 4 等分）
 * @param {number} [o.opacity=60] - 透明度
 */
function weeklyGrid(id, x1, x2, topY, bottomY, o = {}) {
  const divisions = o.divisions || 4;
  const opacity = o.opacity !== undefined ? o.opacity : 60;
  const lineColor = isDark() ? '#444' : '#ddd';
  const span = x2 - x1;
  const elements = [];

  for (let j = 1; j < divisions; j++) {
    const x = x1 + (span * j) / divisions;
    elements.push(line(`${id}_${j}`, x, topY,
      [[0, 0], [0, bottomY - topY]], {
        stroke: lineColor, strokeWidth: 1, strokeStyle: 'dashed',
        roughness: 0, opacity,
      }));
  }

  return {
    elements,
    bounds: { x: x1, y: topY, w: span, h: bottomY - topY },
    groupId: null,
  };
}

module.exports = {
  // A) 提取的组件
  titleBlock,
  tagBadge,
  card,
  legend,
  sectionHeader,
  // B) 新建的组件
  labeledArrow,
  titledBox,
  highlightGroup,
  stepCircle,
  // C) 形状组件
  cylinder,
  cloud,
  // D) 连接线家族
  elbowConnector,
  curvedArrow,
  // E) 分组/边界
  dashedBoundary,
  nodeGroup,
  // F) 更多组件
  statusBadge,
  imagePlaceholder,
  // G) 时间图表装饰
  columnMarker,
  timeBar,
  todayMarker,
  rowStripe,
  phaseBar,
  weeklyGrid,
};
