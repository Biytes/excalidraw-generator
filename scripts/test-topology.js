#!/usr/bin/env node
/**
 * topology.js + position.js 端到端验证
 *
 * 生成 6 个 .excalidraw 文件，覆盖所有拓扑模式：
 *   1. fanOut — 1→6 分发（复现 Wide Fan-out 场景）
 *   2. fanIn — 6→1 聚合
 *   3. chain — 串联流程
 *   4. bus — 总线挂载
 *   5. tree — 递归树
 *   6. combo — 组合场景（fanOut + fanIn，完整 Dispatcher→Workers→Aggregator）
 *
 * 用法: node scripts/test-topology.js
 * 产出: output/excalidraw/test-topo-*.excalidraw
 */

const fs = require('fs');
const path = require('path');
const { resetSeed, rect, text, getColor, wrapExcalidraw, themeColor } = require('../lib/elements');
const { titleBlock } = require('../lib/components');
const {
  below, rightOf, centerX, anchor, distributePoints, stackY, grid, bounds, expand,
} = require('../lib/position');
const { fanOut, fanIn, chain, bus, tree, bidir, resetTopoSeq } = require('../lib/topology');

const OUT_DIR = path.join(__dirname, '..', 'output', 'excalidraw');

function save(name, elements) {
  const data = wrapExcalidraw(elements);
  fs.writeFileSync(path.join(OUT_DIR, `test-topo-${name}.excalidraw`), JSON.stringify(data, null, 2));
  console.log(`  ✓ test-topo-${name}.excalidraw (${elements.length} elements)`);
}

/** 快速创建带文字的矩形，返回 { elements, bounds } */
function box(id, x, y, w, h, label, color = 'blue') {
  const c = getColor(color);
  const els = [];
  const tId = `${id}_t`;
  els.push(rect(id, x, y, w, h, { stroke: c.stroke, bg: c.bg, textId: tId }));
  els.push(text(tId, x + 4, y + 4, w - 8, h - 8, label, {
    fontSize: 14, color: c.text || c.stroke, containerId: id,
    textAlign: 'center', verticalAlign: 'middle',
  }));
  return { elements: els, bounds: { x, y, w, h } };
}

// ═══════════════════════════════════════════════
// Test 1: fanOut — 1→6（复现截图的 Wide Fan-out）
// ═══════════════════════════════════════════════
function testFanOut() {
  resetSeed(); resetTopoSeq();
  const els = [];

  const tb = titleBlock('fo', 500, 20, 'Fan-Out Test (1→6)', 'topology.fanOut');
  els.push(...tb.elements);

  // Dispatcher
  const dispatcher = box('disp', 430, 100, 140, 50, 'Dispatcher', 'blue');
  els.push(...dispatcher.elements);

  // 6 Workers
  const workers = [];
  const xs = distributePoints(6, 50, 950);
  for (let i = 0; i < 6; i++) {
    const w = box(`w${i}`, xs[i] - 60, 280, 120, 45, `Worker ${i + 1}`, i < 3 ? 'teal' : 'orange');
    workers.push(w);
    els.push(...w.elements);
  }

  // fanOut 连线
  const fo = fanOut(dispatcher.bounds, workers.map(w => w.bounds), { stroke: themeColor('title') });
  els.push(...fo.elements);

  save('fanout', els);
}

// ═══════════════════════════════════════════════
// Test 2: fanIn — 6→1
// ═══════════════════════════════════════════════
function testFanIn() {
  resetSeed(); resetTopoSeq();
  const els = [];

  const tb = titleBlock('fi', 500, 20, 'Fan-In Test (6→1)', 'topology.fanIn');
  els.push(...tb.elements);

  // 6 Sources
  const sources = [];
  const xs = distributePoints(6, 50, 950);
  for (let i = 0; i < 6; i++) {
    const s = box(`s${i}`, xs[i] - 60, 80, 120, 45, `Source ${i + 1}`, 'teal');
    sources.push(s);
    els.push(...s.elements);
  }

  // Aggregator
  const agg = box('agg', 430, 280, 140, 50, 'Aggregator', 'green');
  els.push(...agg.elements);

  const fi = fanIn(sources.map(s => s.bounds), agg.bounds, { stroke: themeColor('title') });
  els.push(...fi.elements);

  save('fanin', els);
}

// ═══════════════════════════════════════════════
// Test 3: chain — 串联
// ═══════════════════════════════════════════════
function testChain() {
  resetSeed(); resetTopoSeq();
  const els = [];

  const tb = titleBlock('ch', 400, 20, 'Chain Test (A→B→C→D)', 'topology.chain');
  els.push(...tb.elements);

  const colors = ['blue', 'green', 'orange', 'purple'];
  const labels = ['Input', 'Process', 'Transform', 'Output'];
  const nodes = [];
  const xs = distributePoints(4, 60, 740);
  for (let i = 0; i < 4; i++) {
    const n = box(`n${i}`, xs[i] - 60, 120, 120, 50, labels[i], colors[i]);
    nodes.push(n);
    els.push(...n.elements);
  }

  const ch = chain(nodes.map(n => n.bounds), { direction: 'horizontal' });
  els.push(...ch.elements);

  save('chain', els);
}

// ═══════════════════════════════════════════════
// Test 4: bus — 总线
// ═══════════════════════════════════════════════
function testBus() {
  resetSeed(); resetTopoSeq();
  const els = [];

  const tb = titleBlock('bs', 400, 20, 'Bus Test (Event Bus)', 'topology.bus');
  els.push(...tb.elements);

  // 上方 3 个 producers
  const producers = [];
  for (let i = 0; i < 3; i++) {
    const p = box(`prod${i}`, 100 + i * 200, 80, 130, 45, `Producer ${i + 1}`, 'blue');
    producers.push(p);
    els.push(...p.elements);
  }

  // 下方 4 个 consumers
  const consumers = [];
  for (let i = 0; i < 4; i++) {
    const c = box(`cons${i}`, 50 + i * 180, 280, 130, 45, `Consumer ${i + 1}`, 'green');
    consumers.push(c);
    els.push(...c.elements);
  }

  // 总线
  const busResult = bus({
    spineDirection: 'horizontal',
    spineStart: { x: 30, y: 200 },
    spineEnd: { x: 770, y: 200 },
    drops: [...producers, ...consumers],
    arrows: true,
    stroke: themeColor('title'),
  });
  els.push(...busResult.elements);

  // 总线标签
  els.push(text('bus_label', 370, 185, 60, 20, 'Event Bus', {
    fontSize: 11, color: themeColor('muted'),
  }));

  save('bus', els);
}

// ═══════════════════════════════════════════════
// Test 5: tree — 递归树
// ═══════════════════════════════════════════════
function testTree() {
  resetSeed(); resetTopoSeq();
  const els = [];

  const tb = titleBlock('tr', 500, 20, 'Tree Test (Org Chart)', 'topology.tree');
  els.push(...tb.elements);

  // Root
  const root = box('root', 400, 80, 160, 50, 'CEO', 'purple');
  els.push(...root.elements);

  // Children structure
  const child1 = box('c1', 100, 220, 140, 45, 'CTO', 'blue');
  const child2 = box('c2', 400, 220, 140, 45, 'CFO', 'green');
  const child3 = box('c3', 700, 220, 140, 45, 'COO', 'orange');
  els.push(...child1.elements, ...child2.elements, ...child3.elements);

  // Leaves under CTO
  const leaf1 = box('l1', 30, 360, 120, 40, 'Frontend', 'teal');
  const leaf2 = box('l2', 180, 360, 120, 40, 'Backend', 'teal');
  els.push(...leaf1.elements, ...leaf2.elements);

  // Leaves under COO
  const leaf3 = box('l3', 640, 360, 120, 40, 'Sales', 'yellow');
  const leaf4 = box('l4', 780, 360, 120, 40, 'Support', 'yellow');
  els.push(...leaf3.elements, ...leaf4.elements);

  const tr = tree(root.bounds, [
    {
      bounds: child1.bounds,
      children: [
        { bounds: leaf1.bounds },
        { bounds: leaf2.bounds },
      ],
    },
    { bounds: child2.bounds },
    {
      bounds: child3.bounds,
      children: [
        { bounds: leaf3.bounds },
        { bounds: leaf4.bounds },
      ],
    },
  ], { direction: 'vertical', arrows: true });
  els.push(...tr.elements);

  save('tree', els);
}

// ═══════════════════════════════════════════════
// Test 6: combo — fanOut + fanIn 组合
// （完整复现 Dispatcher → Workers → Aggregator）
// ═══════════════════════════════════════════════
function testCombo() {
  resetSeed(); resetTopoSeq();
  const els = [];

  const tb = titleBlock('cb', 500, 20, 'Wide Fan-out (1→6→1)', 'fanOut + fanIn combo');
  els.push(...tb.elements);

  // Dispatcher
  const dispatcher = box('disp', 430, 90, 140, 50, 'Dispatcher', 'blue');
  els.push(...dispatcher.elements);

  // 6 Workers (分两组)
  const workers = [];
  const xs = distributePoints(6, 50, 950);
  for (let i = 0; i < 6; i++) {
    const color = i < 3 ? 'teal' : 'orange';
    const w = box(`w${i}`, xs[i] - 60, 260, 120, 45, `Worker ${i + 1}`, color);
    workers.push(w);
    els.push(...w.elements);
  }

  // Aggregator
  const agg = box('agg', 430, 430, 140, 50, 'Aggregator', 'green');
  els.push(...agg.elements);

  // fanOut: Dispatcher → Workers
  const fo = fanOut(dispatcher.bounds, workers.map(w => w.bounds));
  els.push(...fo.elements);

  // fanIn: Workers → Aggregator
  const fi = fanIn(workers.map(w => w.bounds), agg.bounds);
  els.push(...fi.elements);

  // Group A / Group B 虚线框（手动画，展示 position.js 的 expand）
  const groupABounds = expand(
    { x: workers[0].bounds.x, y: workers[0].bounds.y,
      w: workers[2].bounds.x + workers[2].bounds.w - workers[0].bounds.x,
      h: workers[0].bounds.h },
    15
  );
  els.push(rect('grpA', groupABounds.x, groupABounds.y, groupABounds.w, groupABounds.h, {
    stroke: getColor('teal').stroke, bg: 'transparent', strokeStyle: 'dashed', strokeWidth: 1,
  }));
  els.push(text('grpA_t', groupABounds.x + 5, groupABounds.y - 18, 60, 16, 'Group A', {
    fontSize: 11, color: getColor('teal').stroke, textAlign: 'left',
  }));

  const groupBBounds = expand(
    { x: workers[3].bounds.x, y: workers[3].bounds.y,
      w: workers[5].bounds.x + workers[5].bounds.w - workers[3].bounds.x,
      h: workers[3].bounds.h },
    15
  );
  els.push(rect('grpB', groupBBounds.x, groupBBounds.y, groupBBounds.w, groupBBounds.h, {
    stroke: getColor('orange').stroke, bg: 'transparent', strokeStyle: 'dashed', strokeWidth: 1,
  }));
  els.push(text('grpB_t', groupBBounds.x + 5, groupBBounds.y - 18, 60, 16, 'Group B', {
    fontSize: 11, color: getColor('orange').stroke, textAlign: 'left',
  }));

  save('combo', els);
}

// ═══════════════════════════════════════════════
// Test 7: position.js 单元验证
// ═══════════════════════════════════════════════
function testPosition() {
  const P = require('../lib/position');

  const b1 = { x: 100, y: 100, w: 200, h: 50 };

  // below
  const bl = P.below(b1, 10);
  console.assert(bl.x === 100 && bl.y === 160, `below failed: ${JSON.stringify(bl)}`);

  // rightOf
  const ro = P.rightOf(b1, 20);
  console.assert(ro.x === 320 && ro.y === 100, `rightOf failed: ${JSON.stringify(ro)}`);

  // centerX / centerY
  console.assert(P.centerX(b1) === 200, 'centerX failed');
  console.assert(P.centerY(b1) === 125, 'centerY failed');

  // anchor
  const top = P.anchor(b1, 'top');
  console.assert(top.x === 200 && top.y === 100, `anchor top failed: ${JSON.stringify(top)}`);
  const br = P.anchor(b1, 'bottomRight');
  console.assert(br.x === 300 && br.y === 150, `anchor bottomRight failed: ${JSON.stringify(br)}`);

  // anchorOffset
  const ao = P.anchorOffset(b1, 'bottom', 0.25);
  console.assert(ao.x === 250 && ao.y === 150, `anchorOffset failed: ${JSON.stringify(ao)}`);

  // distributePoints
  const pts = P.distributePoints(3, 0, 100);
  console.assert(pts[0] === 0 && pts[1] === 50 && pts[2] === 100, `distributePoints failed: ${pts}`);
  const pts1 = P.distributePoints(1, 0, 100);
  console.assert(pts1[0] === 50, `distributePoints(1) failed: ${pts1}`);

  // stackY
  const ys = P.stackY(20, [40, 60, 30], 10);
  console.assert(ys[0] === 20 && ys[1] === 70 && ys[2] === 140, `stackY failed: ${ys}`);

  // grid
  const g = P.grid({
    cols: 2,
    items: [{ w: 100, h: 50 }, { w: 80, h: 50 }, { w: 100, h: 40 }],
    gapX: 10, gapY: 10, startX: 0, startY: 0,
  });
  console.assert(g.positions.length === 3, `grid positions count failed: ${g.positions.length}`);
  console.assert(g.positions[0].x === 0, `grid pos[0].x failed: ${g.positions[0].x}`);

  // boundingBox
  const bb = P.boundingBox([{ x: 10, y: 20, w: 100, h: 50 }, { x: 50, y: 80, w: 60, h: 30 }]);
  console.assert(bb.x === 10 && bb.y === 20 && bb.w === 100 && bb.h === 90, `boundingBox failed: ${JSON.stringify(bb)}`);

  // expand / shrink
  const exp = P.expand(b1, 10);
  console.assert(exp.x === 90 && exp.w === 220, `expand failed: ${JSON.stringify(exp)}`);

  console.log('  ✓ position.js unit tests passed');
}

// ═══════════════════════════════════════════════
// Run all
// ═══════════════════════════════════════════════
console.log('topology.js + position.js verification:');
console.log('');

console.log('Unit tests:');
testPosition();
console.log('');

console.log('Visual tests (.excalidraw output):');
testFanOut();
testFanIn();
testChain();
testBus();
testTree();
testCombo();
console.log('');
console.log('Done. Open output/excalidraw/test-topo-*.excalidraw in Excalidraw to verify visually.');
