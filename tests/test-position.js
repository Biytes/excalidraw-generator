const pos = require('../lib/position');

function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function assertEq(a, b, msg) { if (a !== b) throw new Error(msg || `expected ${b}, got ${a}`); }
function near(a, b, eps) { return Math.abs(a - b) < (eps || 0.01); }

const b1 = { x: 100, y: 50, w: 200, h: 80 };

module.exports = [
  { name: 'below()', fn() {
    const p = pos.below(b1, 10);
    assertEq(p.x, 100); assertEq(p.y, 140);
  }},
  { name: 'rightOf()', fn() {
    const p = pos.rightOf(b1, 20);
    assertEq(p.x, 320); assertEq(p.y, 50);
  }},
  { name: 'above()', fn() {
    const p = pos.above(b1, 30, 5);
    assertEq(p.x, 100); assertEq(p.y, 15);
  }},
  { name: 'leftOf()', fn() {
    const p = pos.leftOf(b1, 50, 10);
    assertEq(p.x, 40); assertEq(p.y, 50);
  }},
  { name: 'centerX/Y/center()', fn() {
    assert(near(pos.centerX(b1), 200));
    assert(near(pos.centerY(b1), 90));
    const c = pos.center(b1);
    assert(near(c.x, 200)); assert(near(c.y, 90));
  }},
  { name: 'centerIn()', fn() {
    const p = pos.centerIn(b1, 50, 20);
    assert(near(p.x, 175)); assert(near(p.y, 80));
  }},
  { name: 'anchor() all sides', fn() {
    const t = pos.anchor(b1, 'top');
    assert(near(t.x, 200)); assertEq(t.y, 50);
    const bot = pos.anchor(b1, 'bottom');
    assertEq(bot.y, 130);
    const l = pos.anchor(b1, 'left');
    assertEq(l.x, 100);
    const r = pos.anchor(b1, 'right');
    assertEq(r.x, 300);
  }},
  { name: 'anchorOffset()', fn() {
    const p = pos.anchorOffset(b1, 'bottom', 0.25);
    assert(near(p.x, 250));
  }},
  { name: 'distributePoints()', fn() {
    const pts = pos.distributePoints(3, 0, 100);
    assertEq(pts.length, 3);
    assertEq(pts[0], 0); assertEq(pts[1], 50); assertEq(pts[2], 100);
  }},
  { name: 'distributePoints(1)', fn() {
    const pts = pos.distributePoints(1, 0, 100);
    assertEq(pts[0], 50);
  }},
  { name: 'distributeBlocks()', fn() {
    const blocks = pos.distributeBlocks(2, 210, 10);
    assertEq(blocks.length, 2);
    assertEq(blocks[0].w, 100); assertEq(blocks[1].x, 110);
  }},
  { name: 'stackY()', fn() {
    const ys = pos.stackY(20, [40, 60, 30], 10);
    assertEq(ys[0], 20); assertEq(ys[1], 70); assertEq(ys[2], 140);
  }},
  { name: 'stackX()', fn() {
    const xs = pos.stackX(0, [50, 30], 5);
    assertEq(xs[0], 0); assertEq(xs[1], 55);
  }},
  { name: 'boundingBox()', fn() {
    const bb = pos.boundingBox([
      { x: 10, y: 20, w: 100, h: 50 },
      { x: 200, y: 5, w: 30, h: 80 },
    ]);
    assertEq(bb.x, 10); assertEq(bb.y, 5);
    assertEq(bb.w, 220); assertEq(bb.h, 80);
  }},
  { name: 'grid()', fn() {
    const result = pos.grid({
      cols: 2, items: [{ w: 50, h: 30 }, { w: 50, h: 30 }, { w: 50, h: 30 }],
      gapX: 10, gapY: 10, startX: 0, startY: 0,
    });
    assertEq(result.positions.length, 3);
    assert(result.bounds.w > 0);
  }},
  { name: 'expand()', fn() {
    const ex = pos.expand(b1, 10);
    assertEq(ex.x, 90); assertEq(ex.y, 40);
    assertEq(ex.w, 220); assertEq(ex.h, 100);
  }},
  { name: 'shrink()', fn() {
    const sh = pos.shrink(b1, 10);
    assertEq(sh.x, 110); assertEq(sh.w, 180);
  }},
  { name: 'offset()', fn() {
    const o = pos.offset(b1, 5, -5);
    assertEq(o.x, 105); assertEq(o.y, 45); assertEq(o.w, 200);
  }},
];
