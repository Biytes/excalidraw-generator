const { validateConfig, suggestImprovements, VALID_COLORS } = require('../lib/validate');

function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function assertEq(a, b, msg) { if (a !== b) throw new Error(msg || `expected ${b}, got ${a}`); }

module.exports = [
  { name: 'gantt: valid config passes', fn() {
    const errs = validateConfig('gantt', {
      title: 'Test', groups: [{ name: 'G1', tasks: [{ name: 'T1', start: '2026-01-01', end: '2026-01-10' }] }]
    });
    assertEq(errs.length, 0);
  }},

  { name: 'gantt: missing groups fails', fn() {
    const errs = validateConfig('gantt', { title: 'Test' });
    assert(errs.length > 0);
    assert(errs.some(e => e.includes('groups')));
  }},

  { name: 'gantt: bad date format fails', fn() {
    const errs = validateConfig('gantt', {
      groups: [{ name: 'G', tasks: [{ name: 'T', start: '2026/1/1', end: '2026-01-10' }] }]
    });
    assert(errs.some(e => e.includes('YYYY-MM-DD')));
  }},

  { name: 'gantt: invalid color detected', fn() {
    const errs = validateConfig('gantt', {
      groups: [{ name: 'G', tasks: [{ name: 'T', start: '2026-01-01', end: '2026-01-10', color: 'bule' }] }]
    });
    assert(errs.some(e => e.includes('bule') && e.includes('blue')));
  }},

  { name: 'flowchart: valid config passes', fn() {
    const errs = validateConfig('flowchart', {
      nodes: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }],
      edges: [{ from: 'a', to: 'b' }]
    });
    assertEq(errs.length, 0);
  }},

  { name: 'flowchart: duplicate node id fails', fn() {
    const errs = validateConfig('flowchart', {
      nodes: [{ id: 'a', text: 'A' }, { id: 'a', text: 'B' }],
      edges: []
    });
    assert(errs.some(e => e.includes('重复')));
  }},

  { name: 'flowchart: edge refs non-existent node', fn() {
    const errs = validateConfig('flowchart', {
      nodes: [{ id: 'a', text: 'A' }],
      edges: [{ from: 'a', to: 'z' }]
    });
    assert(errs.some(e => e.includes('z')));
  }},

  { name: 'barchart: valid config passes', fn() {
    const errs = validateConfig('barchart', {
      data: [{ label: 'A', value: 100 }]
    });
    assertEq(errs.length, 0);
  }},

  { name: 'barchart: NaN value fails', fn() {
    const errs = validateConfig('barchart', {
      data: [{ label: 'A', value: NaN }]
    });
    assert(errs.some(e => e.includes('有限数字')));
  }},

  { name: 'mindmap: valid config passes', fn() {
    const errs = validateConfig('mindmap', {
      root: { text: 'Root', children: [{ text: 'A' }] }
    });
    assertEq(errs.length, 0);
  }},

  { name: 'timeline: empty phases fails', fn() {
    const errs = validateConfig('timeline', { phases: [] });
    assert(errs.some(e => e.includes('不能为空')));
  }},

  { name: 'matrix: needs exactly 4 quadrants', fn() {
    const errs = validateConfig('matrix', {
      quadrants: [{ title: 'A', color: 'blue' }, { title: 'B', color: 'green' }]
    });
    assert(errs.some(e => e.includes('4')));
  }},

  { name: 'table: column count mismatch fails', fn() {
    const errs = validateConfig('table', {
      headers: ['A', 'B'], rows: [['1', '2', '3']]
    });
    assert(errs.some(e => e.includes('列数')));
  }},

  { name: 'common: invalid style detected', fn() {
    const errs = validateConfig('gantt', {
      style: 'forml',
      groups: [{ name: 'G', tasks: [{ name: 'T', start: '2026-01-01', end: '2026-01-10' }] }]
    });
    assert(errs.some(e => e.includes('style')));
  }},

  { name: 'common: invalid colorTheme detected', fn() {
    const errs = validateConfig('gantt', {
      colorTheme: 'nordd',
      groups: [{ name: 'G', tasks: [{ name: 'T', start: '2026-01-01', end: '2026-01-10' }] }]
    });
    assert(errs.some(e => e.includes('colorTheme')));
  }},

  { name: 'unknown type fails', fn() {
    const errs = validateConfig('unknown_type', {});
    assert(errs.some(e => e.includes('未知')));
  }},

  { name: 'suggestImprovements: no title suggestion', fn() {
    const tips = suggestImprovements('gantt', { groups: [] });
    assert(tips.some(t => t.includes('title')));
  }},

  { name: 'suggestImprovements: gantt timeRange hint', fn() {
    const tips = suggestImprovements('gantt', { title: 'T', groups: [] });
    assert(tips.some(t => t.includes('timeRange')));
  }},

  { name: 'VALID_COLORS has 11 entries', fn() {
    assertEq(VALID_COLORS.length, 11);
    assert(VALID_COLORS.includes('blue'));
    assert(VALID_COLORS.includes('done'));
  }},
];
