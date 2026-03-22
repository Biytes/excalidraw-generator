/**
 * Excalidraw 连线拓扑模板
 *
 * 解决的问题：消除 N 条独立箭头的反模式，提供人类直觉的连线策略
 *
 * 核心拓扑：
 *   1. fanOut  — 1→N 分发（主干→母线→分支）
 *   2. fanIn   — N→1 聚合（分支→母线→主干）
 *   3. chain   — 串联（A→B→C→D）
 *   4. bus     — 总线挂载（水平/垂直母线 + N 个下挂）
 *   5. tree    — 递归分支（从 mindmap elbow 模式提取通用化）
 *
 * 设计原则：
 *   - 输入 bounds { x, y, w, h }，不关心元素是怎么画的
 *   - 输出 { elements: [...], bounds: { x, y, w, h } }，与 components.js 统一格式
 *   - 用 position.js 的 anchor() 获取连接点
 *   - 用 elements.js 的 arrow() / line() 生成元素
 */

const { line, arrow, themeColor } = require('./elements');
const { anchor, centerX, centerY, boundingBox } = require('./position');

let _topoSeq = 0;
function _id(prefix) { return `topo_${prefix}_${_topoSeq++}`; }

/** 重置序号（在 resetSeed 时调用） */
function resetTopoSeq() { _topoSeq = 0; }

// ─── 内部工具 ───────────────────────────────────

/**
 * 判断方向：vertical（上下排列）或 horizontal（左右排列）
 *
 * 策略：看 source 到 targets 重心的方向，不是看每个 target 的 delta。
 * 否则 targets 横向分散时会误判为 horizontal。
 */
function _inferDirection(sourceBounds, targetBoundsList) {
  const sc = { x: centerX(sourceBounds), y: centerY(sourceBounds) };
  // 算 targets 的重心
  let comX = 0, comY = 0;
  for (const t of targetBoundsList) {
    comX += centerX(t);
    comY += centerY(t);
  }
  comX /= targetBoundsList.length;
  comY /= targetBoundsList.length;
  const dx = Math.abs(comX - sc.x);
  const dy = Math.abs(comY - sc.y);
  return dy >= dx ? 'vertical' : 'horizontal';
}

/**
 * 生成直线段（line 元素）
 * 连线默认 formal（roughness: 0）— 连线需要干净直，形状可以 sketch
 */
function _seg(prefix, x1, y1, x2, y2, opts = {}) {
  return line(_id(prefix), x1, y1,
    [[0, 0], [x2 - x1, y2 - y1]],
    { stroke: opts.stroke || themeColor('title'), strokeWidth: opts.strokeWidth || 2, roughness: 0 }
  );
}

/**
 * 生成箭头段
 * 连线默认 formal（roughness: 0）
 */
function _arr(prefix, x1, y1, x2, y2, opts = {}) {
  return arrow(_id(prefix), x1, y1,
    [[0, 0], [x2 - x1, y2 - y1]],
    {
      stroke: opts.stroke || themeColor('title'),
      strokeWidth: opts.strokeWidth || 2,
      roughness: 0,
      endArrowhead: opts.endArrowhead || 'arrow',
      startArrowhead: opts.startArrowhead || null,
    }
  );
}

// ─── 1. fanOut ──────────────────────────────────

/**
 * 1→N 扇出连线（主干 + 母线 + 分支箭头）
 *
 * 视觉效果：
 *   Source
 *     |          ← 主干（trunk）
 *     ├──┬──┬──┐ ← 母线（bus bar）
 *     ↓  ↓  ↓  ↓ ← 分支箭头（branches）
 *    T1 T2 T3 T4
 *
 * @param {object} source - source bounds { x, y, w, h }
 * @param {object[]} targets - target bounds 数组
 * @param {object} [opts]
 * @param {'vertical'|'horizontal'|'auto'} [opts.direction='auto'] - 连线方向
 * @param {number} [opts.trunkRatio=0.4] - 主干占 source→targets 间距的比例
 * @param {string} [opts.stroke] - 线条颜色
 * @param {number} [opts.strokeWidth=2]
 * @param {string} [opts.endArrowhead='arrow']
 * @returns {{ elements: any[], bounds: { x, y, w, h } }}
 */
function fanOut(source, targets, opts = {}) {
  if (targets.length === 0) return { elements: [], bounds: { x: 0, y: 0, w: 0, h: 0 } };
  if (targets.length === 1) {
    return chain([source, targets[0]], opts);
  }

  const dir = opts.direction === 'auto' || !opts.direction
    ? _inferDirection(source, targets) : opts.direction;
  const trunkRatio = opts.trunkRatio || 0.4;
  const lineOpts = { stroke: opts.stroke, strokeWidth: opts.strokeWidth };
  const arrowOpts = { ...lineOpts, endArrowhead: opts.endArrowhead || 'arrow' };
  const elements = [];

  if (dir === 'vertical') {
    // Source 在上，targets 在下
    const srcBottom = anchor(source, 'bottom');
    const targetTops = targets.map(t => anchor(t, 'top'));

    // 母线 Y：在 source bottom 和最近 target top 之间
    const minTargetY = Math.min(...targetTops.map(t => t.y));
    const gap = minTargetY - srcBottom.y;
    const busY = srcBottom.y + gap * trunkRatio;

    // 1) 主干：source bottom → bus bar
    elements.push(_seg('trunk', srcBottom.x, srcBottom.y, srcBottom.x, busY, lineOpts));

    // 2) 母线：水平线连接所有分支 x 坐标
    const xs = targetTops.map(t => t.x).sort((a, b) => a - b);
    elements.push(_seg('bus', xs[0], busY, xs[xs.length - 1], busY, lineOpts));

    // 3) 分支箭头：bus bar → 每个 target top
    for (let i = 0; i < targets.length; i++) {
      const tx = targetTops[i].x;
      const ty = targetTops[i].y;
      elements.push(_arr(`br_${i}`, tx, busY, tx, ty, arrowOpts));
    }
  } else {
    // Source 在左，targets 在右
    const srcRight = anchor(source, 'right');
    const targetLefts = targets.map(t => anchor(t, 'left'));

    const minTargetX = Math.min(...targetLefts.map(t => t.x));
    const gap = minTargetX - srcRight.x;
    const busX = srcRight.x + gap * trunkRatio;

    // 1) 主干
    elements.push(_seg('trunk', srcRight.x, srcRight.y, busX, srcRight.y, lineOpts));

    // 2) 母线
    const ys = targetLefts.map(t => t.y).sort((a, b) => a - b);
    elements.push(_seg('bus', busX, ys[0], busX, ys[ys.length - 1], lineOpts));

    // 3) 分支箭头
    for (let i = 0; i < targets.length; i++) {
      const ty = targetLefts[i].y;
      const tx = targetLefts[i].x;
      elements.push(_arr(`br_${i}`, busX, ty, tx, ty, arrowOpts));
    }
  }

  const allBounds = [source, ...targets];
  return { elements, bounds: boundingBox(allBounds) };
}

// ─── 2. fanIn ───────────────────────────────────

/**
 * N→1 聚合连线（分支 + 母线 + 主干箭头）
 *
 * 视觉效果：
 *    S1 S2 S3 S4
 *     ↓  ↓  ↓  ↓ ← 分支线（branches）
 *     └──┴──┴──┘ ← 母线（bus bar）
 *         |      ← 主干箭头（trunk）
 *       Target
 *
 * @param {object[]} sources - source bounds 数组
 * @param {object} target - target bounds { x, y, w, h }
 * @param {object} [opts] - 同 fanOut
 * @returns {{ elements: any[], bounds: { x, y, w, h } }}
 */
function fanIn(sources, target, opts = {}) {
  if (sources.length === 0) return { elements: [], bounds: { x: 0, y: 0, w: 0, h: 0 } };
  if (sources.length === 1) {
    return chain([sources[0], target], opts);
  }

  const dir = opts.direction === 'auto' || !opts.direction
    ? _inferDirection(target, sources) : opts.direction;
  const trunkRatio = opts.trunkRatio || 0.4;
  const lineOpts = { stroke: opts.stroke, strokeWidth: opts.strokeWidth };
  const arrowOpts = { ...lineOpts, endArrowhead: opts.endArrowhead || 'arrow' };
  const elements = [];

  if (dir === 'vertical') {
    // Sources 在上，target 在下
    const srcBottoms = sources.map(s => anchor(s, 'bottom'));
    const tgtTop = anchor(target, 'top');

    const maxSrcY = Math.max(...srcBottoms.map(s => s.y));
    const gap = tgtTop.y - maxSrcY;
    const busY = maxSrcY + gap * (1 - trunkRatio);

    // 1) 分支线：每个 source bottom → bus bar
    for (let i = 0; i < sources.length; i++) {
      const sx = srcBottoms[i].x;
      const sy = srcBottoms[i].y;
      elements.push(_seg(`br_${i}`, sx, sy, sx, busY, lineOpts));
    }

    // 2) 母线
    const xs = srcBottoms.map(s => s.x).sort((a, b) => a - b);
    elements.push(_seg('bus', xs[0], busY, xs[xs.length - 1], busY, lineOpts));

    // 3) 主干箭头：bus bar → target top
    elements.push(_arr('trunk', tgtTop.x, busY, tgtTop.x, tgtTop.y, arrowOpts));
  } else {
    // Sources 在左，target 在右
    const srcRights = sources.map(s => anchor(s, 'right'));
    const tgtLeft = anchor(target, 'left');

    const maxSrcX = Math.max(...srcRights.map(s => s.x));
    const gap = tgtLeft.x - maxSrcX;
    const busX = maxSrcX + gap * (1 - trunkRatio);

    // 1) 分支线
    for (let i = 0; i < sources.length; i++) {
      const sy = srcRights[i].y;
      const sx = srcRights[i].x;
      elements.push(_seg(`br_${i}`, sx, sy, busX, sy, lineOpts));
    }

    // 2) 母线
    const ys = srcRights.map(s => s.y).sort((a, b) => a - b);
    elements.push(_seg('bus', busX, ys[0], busX, ys[ys.length - 1], lineOpts));

    // 3) 主干箭头
    elements.push(_arr('trunk', busX, tgtLeft.y, tgtLeft.x, tgtLeft.y, arrowOpts));
  }

  const allBounds = [...sources, target];
  return { elements, bounds: boundingBox(allBounds) };
}

// ─── 3. chain ───────────────────────────────────

/**
 * 串联连线 A→B→C→D
 *
 * @param {object[]} nodes - bounds 数组，按连接顺序
 * @param {object} [opts]
 * @param {'vertical'|'horizontal'|'auto'} [opts.direction='auto']
 * @param {string} [opts.stroke]
 * @param {number} [opts.strokeWidth=2]
 * @param {string} [opts.endArrowhead='arrow']
 * @returns {{ elements: any[], bounds: { x, y, w, h } }}
 */
function chain(nodes, opts = {}) {
  if (nodes.length < 2) return { elements: [], bounds: nodes[0] || { x: 0, y: 0, w: 0, h: 0 } };

  const arrowOpts = {
    stroke: opts.stroke,
    strokeWidth: opts.strokeWidth,
    endArrowhead: opts.endArrowhead || 'arrow',
  };
  const elements = [];

  for (let i = 0; i < nodes.length - 1; i++) {
    const from = nodes[i];
    const to = nodes[i + 1];

    // 自动判断每段的方向
    const segDir = opts.direction === 'auto' || !opts.direction
      ? _inferDirection(from, [to]) : opts.direction;

    let start, end;
    if (segDir === 'vertical') {
      // from 在上还是下？
      if (centerY(from) < centerY(to)) {
        start = anchor(from, 'bottom');
        end = anchor(to, 'top');
      } else {
        start = anchor(from, 'top');
        end = anchor(to, 'bottom');
      }
    } else {
      if (centerX(from) < centerX(to)) {
        start = anchor(from, 'right');
        end = anchor(to, 'left');
      } else {
        start = anchor(from, 'left');
        end = anchor(to, 'right');
      }
    }

    elements.push(_arr(`ch_${i}`, start.x, start.y, end.x, end.y, arrowOpts));
  }

  return { elements, bounds: boundingBox(nodes) };
}

// ─── 4. bus ─────────────────────────────────────

/**
 * 总线拓扑：一条主干线 + N 个挂载点
 *
 * 视觉效果（vertical spine）：
 *     D1   D2   D3
 *      |    |    |    ← 分支
 *   ───┼────┼────┼─── ← 母线（spine）
 *
 * 视觉效果（horizontal spine）：
 *   ┬── D1
 *   │
 *   ┼── D2
 *   │
 *   ┴── D3
 *
 * @param {object} opts
 * @param {'vertical'|'horizontal'} opts.spineDirection - 母线方向
 * @param {{ x: number, y: number }} opts.spineStart - 母线起点
 * @param {{ x: number, y: number }} opts.spineEnd - 母线终点
 * @param {object[]} opts.drops - 挂载节点的 bounds 数组
 * @param {'top'|'bottom'|'left'|'right'|'auto'} [opts.dropSide='auto'] - 分支从节点哪边出发
 * @param {string} [opts.stroke]
 * @param {number} [opts.strokeWidth=2]
 * @param {boolean} [opts.arrows=false] - 分支是否带箭头
 * @returns {{ elements: any[], bounds: { x, y, w, h } }}
 */
function bus(opts) {
  const { spineStart, spineEnd, drops = [], spineDirection = 'horizontal' } = opts;
  const lineOpts = { stroke: opts.stroke, strokeWidth: opts.strokeWidth };
  const elements = [];

  // 1) 母线
  elements.push(_seg('spine', spineStart.x, spineStart.y, spineEnd.x, spineEnd.y, lineOpts));

  // 2) 分支
  for (let i = 0; i < drops.length; i++) {
    const drop = drops[i];
    let dropPoint, spinePoint;

    if (spineDirection === 'horizontal') {
      // 母线是水平的，分支垂直连接
      const dropCx = centerX(drop);
      spinePoint = { x: dropCx, y: spineStart.y }; // 投影到母线上

      // 自动判断 drop 在母线上方还是下方
      const dropSide = opts.dropSide === 'auto' || !opts.dropSide
        ? (centerY(drop) < spineStart.y ? 'bottom' : 'top')
        : opts.dropSide;
      dropPoint = anchor(drop, dropSide);
    } else {
      // 母线是垂直的，分支水平连接
      const dropCy = centerY(drop);
      spinePoint = { x: spineStart.x, y: dropCy };

      const dropSide = opts.dropSide === 'auto' || !opts.dropSide
        ? (centerX(drop) < spineStart.x ? 'right' : 'left')
        : opts.dropSide;
      dropPoint = anchor(drop, dropSide);
    }

    if (opts.arrows) {
      elements.push(_arr(`drop_${i}`, spinePoint.x, spinePoint.y,
        dropPoint.x, dropPoint.y, { ...lineOpts, endArrowhead: 'arrow' }));
    } else {
      elements.push(_seg(`drop_${i}`, spinePoint.x, spinePoint.y,
        dropPoint.x, dropPoint.y, lineOpts));
    }
  }

  const allBounds = drops.length > 0
    ? [{ x: Math.min(spineStart.x, spineEnd.x), y: Math.min(spineStart.y, spineEnd.y),
         w: Math.abs(spineEnd.x - spineStart.x), h: Math.abs(spineEnd.y - spineStart.y) },
       ...drops]
    : [{ x: spineStart.x, y: spineStart.y,
         w: spineEnd.x - spineStart.x, h: spineEnd.y - spineStart.y }];

  return { elements, bounds: boundingBox(allBounds) };
}

// ─── 5. tree ────────────────────────────────────

/**
 * 递归树形连线（从 mindmap elbow 模式通用化）
 *
 * 视觉效果：
 *   Root ─┬── Child1 ─┬── Leaf1
 *         │           └── Leaf2
 *         └── Child2
 *
 * @param {object} root - 根节点 bounds
 * @param {{ bounds: object, children?: object[] }[]} children - 子节点数组（可嵌套）
 * @param {object} [opts]
 * @param {'horizontal'|'vertical'} [opts.direction='horizontal'] - 树展开方向
 * @param {number} [opts.trunkLen=30] - 主干从 root 延伸的长度
 * @param {string} [opts.stroke]
 * @param {number} [opts.strokeWidth=2]
 * @param {boolean} [opts.arrows=false]
 * @returns {{ elements: any[], bounds: { x, y, w, h } }}
 */
function tree(root, children, opts = {}) {
  const elements = [];
  const allBounds = [root];

  function renderLevel(parent, kids, depth) {
    if (!kids || kids.length === 0) return;

    const dir = opts.direction || 'horizontal';
    const trunkLen = opts.trunkLen || 30;
    const lineOpts = { stroke: opts.stroke, strokeWidth: opts.strokeWidth };
    const makeBranch = opts.arrows ? _arr : _seg;

    if (dir === 'horizontal') {
      // 树向右展开
      const parentRight = anchor(parent, 'right');
      const trunkX = parentRight.x + trunkLen;

      // 主干：parent → trunkX
      elements.push(_seg(`t${depth}_trunk`, parentRight.x, parentRight.y,
        trunkX, parentRight.y, lineOpts));

      // 竖线：连接所有 children 的 y 坐标
      const childYs = kids.map(k => centerY(k.bounds));
      if (childYs.length > 1) {
        const minY = Math.min(...childYs);
        const maxY = Math.max(...childYs);
        elements.push(_seg(`t${depth}_vert`, trunkX, minY, trunkX, maxY, lineOpts));
      }

      // 分支：trunkX → 每个 child
      for (let i = 0; i < kids.length; i++) {
        const child = kids[i];
        const childLeft = anchor(child.bounds, 'left');
        const childCy = centerY(child.bounds);

        elements.push(makeBranch(`t${depth}_br_${i}`,
          trunkX, childCy, childLeft.x, childLeft.y,
          { ...lineOpts, endArrowhead: opts.arrows ? 'arrow' : undefined }));

        allBounds.push(child.bounds);

        // 递归
        if (child.children && child.children.length > 0) {
          renderLevel(child.bounds, child.children, depth + 1);
        }
      }
    } else {
      // 树向下展开
      const parentBottom = anchor(parent, 'bottom');
      const trunkY = parentBottom.y + trunkLen;

      elements.push(_seg(`t${depth}_trunk`, parentBottom.x, parentBottom.y,
        parentBottom.x, trunkY, lineOpts));

      const childXs = kids.map(k => centerX(k.bounds));
      if (childXs.length > 1) {
        const minX = Math.min(...childXs);
        const maxX = Math.max(...childXs);
        elements.push(_seg(`t${depth}_horiz`, minX, trunkY, maxX, trunkY, lineOpts));
      }

      for (let i = 0; i < kids.length; i++) {
        const child = kids[i];
        const childTop = anchor(child.bounds, 'top');
        const childCx = centerX(child.bounds);

        elements.push(makeBranch(`t${depth}_br_${i}`,
          childCx, trunkY, childTop.x, childTop.y,
          { ...lineOpts, endArrowhead: opts.arrows ? 'arrow' : undefined }));

        allBounds.push(child.bounds);

        if (child.children && child.children.length > 0) {
          renderLevel(child.bounds, child.children, depth + 1);
        }
      }
    }
  }

  renderLevel(root, children, 0);
  return { elements, bounds: boundingBox(allBounds) };
}

// ─── 6. bidir ───────────────────────────────────

/**
 * 双向连线（A ↔ B）
 *
 * @param {object} a - bounds
 * @param {object} b - bounds
 * @param {object} [opts]
 * @param {'vertical'|'horizontal'|'auto'} [opts.direction='auto']
 * @param {string} [opts.stroke]
 * @param {number} [opts.strokeWidth=2]
 * @returns {{ elements: any[], bounds: { x, y, w, h } }}
 */
function bidir(a, b, opts = {}) {
  const dir = opts.direction === 'auto' || !opts.direction
    ? _inferDirection(a, [b]) : opts.direction;
  const arrowOpts = {
    stroke: opts.stroke,
    strokeWidth: opts.strokeWidth,
    startArrowhead: 'arrow',
    endArrowhead: 'arrow',
  };

  let start, end;
  if (dir === 'vertical') {
    if (centerY(a) < centerY(b)) {
      start = anchor(a, 'bottom');
      end = anchor(b, 'top');
    } else {
      start = anchor(a, 'top');
      end = anchor(b, 'bottom');
    }
  } else {
    if (centerX(a) < centerX(b)) {
      start = anchor(a, 'right');
      end = anchor(b, 'left');
    } else {
      start = anchor(a, 'left');
      end = anchor(b, 'right');
    }
  }

  const elements = [_arr('bidir', start.x, start.y, end.x, end.y, arrowOpts)];
  return { elements, bounds: boundingBox([a, b]) };
}

module.exports = {
  fanOut,
  fanIn,
  chain,
  bus,
  tree,
  bidir,
  resetTopoSeq,
};
