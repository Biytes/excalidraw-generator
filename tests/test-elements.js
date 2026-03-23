const { text, rect, diamond, line, arrow, ellipse, pill, hexagon, parallelogram,
  seed, resetSeed, setStyle, getStyle, setTheme, getTheme, isDark, themeColor,
  setColorTheme, getColorTheme, estimateTextWidth, genGroupId, labeledRect,
  wireBindings, wrapExcalidraw, getColor, contrastText,
  cubicBezier, sCurvePoints } = require('../lib/elements');

function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function assertEq(a, b, msg) { if (a !== b) throw new Error(msg || `expected ${b}, got ${a}`); }

module.exports = [
  { name: 'resetSeed resets all state', fn() {
    resetSeed();
    assertEq(getStyle(), 'sketch');
    assertEq(getTheme(), 'light');
  }},

  { name: 'setStyle sketch/formal', fn() {
    setStyle('formal'); assertEq(getStyle(), 'formal');
    setStyle('sketch'); assertEq(getStyle(), 'sketch');
    setStyle('invalid'); assertEq(getStyle(), 'sketch');
  }},

  { name: 'setTheme light/dark', fn() {
    setTheme('dark'); assertEq(getTheme(), 'dark'); assert(isDark());
    setTheme('light'); assertEq(getTheme(), 'light'); assert(!isDark());
    setTheme('invalid'); assertEq(getTheme(), 'light');
  }},

  { name: 'themeColor returns valid colors', fn() {
    setTheme('light');
    assert(themeColor('title').startsWith('#'));
    assert(themeColor('bg').startsWith('#'));
    setTheme('dark');
    assert(themeColor('title').startsWith('#'));
    setTheme('light');
  }},

  { name: 'setColorTheme valid/invalid', fn() {
    setColorTheme('pastel'); assertEq(getColorTheme(), 'pastel');
    setColorTheme('nonexistent'); assertEq(getColorTheme(), 'default');
    setColorTheme('default');
  }},

  { name: 'text() returns valid element', fn() {
    resetSeed();
    const el = text('t1', 10, 20, 100, 30, 'Hello', { fontSize: 14 });
    assertEq(el.type, 'text');
    assertEq(el.id, 't1');
    assertEq(el.x, 10);
    assertEq(el.text, 'Hello');
    assertEq(el.fontSize, 14);
  }},

  { name: 'rect() returns valid element', fn() {
    resetSeed();
    const el = rect('r1', 0, 0, 100, 50, { stroke: '#000', bg: '#fff' });
    assertEq(el.type, 'rectangle');
    assertEq(el.width, 100);
    assertEq(el.height, 50);
  }},

  { name: 'diamond() returns valid element', fn() {
    resetSeed();
    const el = diamond('d1', 0, 0, 80, 60);
    assertEq(el.type, 'diamond');
  }},

  { name: 'arrow() returns valid element with points', fn() {
    resetSeed();
    const el = arrow('a1', 0, 0, [[0,0],[100,50]]);
    assertEq(el.type, 'arrow');
    assertEq(el.points.length, 2);
    assertEq(el.endArrowhead, 'arrow');
  }},

  { name: 'line() returns valid element', fn() {
    resetSeed();
    const el = line('l1', 0, 0, [[0,0],[100,0]]);
    assertEq(el.type, 'line');
  }},

  { name: 'ellipse() returns valid element', fn() {
    resetSeed();
    const el = ellipse('e1', 0, 0, 40, 40);
    assertEq(el.type, 'ellipse');
  }},

  { name: 'pill() is rect with roundness', fn() {
    resetSeed();
    const el = pill('p1', 0, 0, 100, 30);
    assertEq(el.type, 'rectangle');
    assert(el.roundness && el.roundness.type === 3);
  }},

  { name: 'hexagon() returns line-based polygon', fn() {
    resetSeed();
    const el = hexagon('h1', 0, 0, 100, 60);
    assertEq(el.type, 'line');
    assert(el.points.length >= 6);
  }},

  { name: 'parallelogram() returns line-based polygon', fn() {
    resetSeed();
    const el = parallelogram('pg1', 0, 0, 120, 50);
    assertEq(el.type, 'line');
    assert(el.points.length >= 4);
  }},

  { name: 'estimateTextWidth handles CJK', fn() {
    const w1 = estimateTextWidth('Hello', 14);
    const w2 = estimateTextWidth('你好世界', 14);
    assert(w2 > w1, 'CJK should be wider');
    assert(w1 > 0);
  }},

  { name: 'genGroupId produces unique IDs', fn() {
    resetSeed();
    const a = genGroupId('test');
    const b = genGroupId('test');
    assert(a !== b, 'group IDs should be unique');
    assert(a.startsWith('test_'));
  }},

  { name: 'getColor returns palette with required fields', fn() {
    resetSeed();
    setColorTheme('default');
    const c = getColor('blue');
    assert(c.stroke, 'missing stroke');
    assert(c.bg, 'missing bg');
    assert(c.text, 'missing text');
  }},

  { name: 'contrastText returns readable color', fn() {
    const dark = contrastText('#ffffff', '#000000');
    assertEq(dark, '#000000');
    const light = contrastText('#000000', '#ffffff');
    assertEq(light, '#ffffff');
  }},

  { name: 'labeledRect returns elements + bounds', fn() {
    resetSeed(); setColorTheme('default');
    const r = labeledRect('lr1', 200, 100, 'Test Label', { color: 'blue' });
    assert(r.elements.length >= 2, 'should have rect + text');
    assert(r.bounds.w > 0);
    assert(r.bounds.h > 0);
  }},

  { name: 'labeledRect topLeft origin', fn() {
    resetSeed(); setColorTheme('default');
    const r = labeledRect('lr2', 50, 50, 'Label', { color: 'green', origin: 'topLeft', w: 100, h: 40 });
    assertEq(r.bounds.x, 50);
    assertEq(r.bounds.y, 50);
  }},

  { name: 'wireBindings links arrows to targets', fn() {
    resetSeed();
    const r = rect('node1', 0, 0, 100, 50);
    const a = arrow('arr1', 0, 0, [[0,0],[50,50]], { endBinding: { elementId: 'node1', focus: 0, gap: 5 } });
    const els = [r, a];
    wireBindings(els);
    assert(r.boundElements, 'target should have boundElements');
    assert(r.boundElements.some(be => be.id === 'arr1'));
  }},

  { name: 'wrapExcalidraw returns valid structure', fn() {
    resetSeed();
    const els = [rect('wr1', 0, 0, 100, 50)];
    const result = wrapExcalidraw(els);
    assertEq(result.type, 'excalidraw');
    assertEq(result.version, 2);
    assert(Array.isArray(result.elements));
    assert(result.appState);
  }},

  { name: 'cubicBezier at t=0 and t=1', fn() {
    const v0 = cubicBezier(0, 0, 10, 20, 100);
    const v1 = cubicBezier(1, 0, 10, 20, 100);
    assertEq(v0, 0);
    assertEq(v1, 100);
  }},

  { name: 'sCurvePoints produces correct count', fn() {
    const pts = sCurvePoints(0, 0, 100, 50, 10);
    assertEq(pts.length, 11);
    assertEq(pts[0][0], 0);
    assertEq(pts[0][1], 0);
  }},

  { name: 'seed() auto-increments', fn() {
    resetSeed();
    const s1 = seed();
    const s2 = seed();
    assert(s2 > s1, 'seed should increment');
  }},
];
