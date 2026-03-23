const { resetSeed, setColorTheme } = require('../lib/elements');
const { validateConfig } = require('../lib/validate');
const { checkFidelity, checkQuality } = require('../lib/validate-output');

function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }

const GENERATORS = {
  gantt:     { fn: require('../generators/gantt').generateGantt, config: { title:'T', groups:[{ name:'G', color:'blue', tasks:[{ name:'Task', start:'2026-01-01', end:'2026-01-10' }] }] }},
  flowchart: { fn: require('../generators/flowchart').generateFlowchart, config: { title:'T', nodes:[{id:'a',text:'A',color:'blue'},{id:'b',text:'B',color:'green'}], edges:[{from:'a',to:'b'}] }},
  timeline:  { fn: require('../generators/timeline').generateTimeline, config: { title:'T', phases:[{name:'P1',color:'blue'},{name:'P2',color:'green'}] }},
  barchart:  { fn: require('../generators/barchart').generateBarchart, config: { title:'T', data:[{label:'A',value:100},{label:'B',value:200}] }},
  mindmap:   { fn: require('../generators/mindmap').generateMindmap, config: { title:'T', root:{text:'Root',children:[{text:'A'},{text:'B'}]} }},
  layered:   { fn: require('../generators/layered').generateLayered, config: { title:'T', layers:[{name:'L1',color:'blue',items:[{text:'I1'}]},{name:'L2',color:'green',items:[{text:'I2'}]}] }},
  milestone: { fn: require('../generators/milestone').generateMilestone, config: { title:'T', items:[{name:'M1',date:'3.1',color:'blue'},{name:'M2',date:'4.1',color:'green'}] }},
  stepper:   { fn: require('../generators/stepper').generateStepper, config: { title:'T', steps:[{icon:'1',title:'S1',color:'blue'},{icon:'2',title:'S2',color:'green'}] }},
  cardgrid:  { fn: require('../generators/cardgrid').generateCardgrid, config: { title:'T', columns:2, cards:[{title:'C1',color:'blue',bullets:['a']},{title:'C2',color:'green',bullets:['b']}] }},
  matrix:    { fn: require('../generators/matrix').generateMatrix, config: { title:'T', quadrants:[{title:'Q1',color:'blue',items:['a']},{title:'Q2',color:'green',items:['b']},{title:'Q3',color:'orange',items:['c']},{title:'Q4',color:'gray',items:['d']}] }},
  table:     { fn: require('../generators/table').generateTable, config: { title:'T', headers:['H1','H2'], rows:[['a','b'],['c','d']] }},
  profile:   { fn: require('../generators/profile').generateProfile, config: { title:'T', sections:[{title:'S1',type:'bullets',items:['x','y']},{title:'S2',type:'stepper',steps:[{icon:'1',title:'A',color:'blue'}]}] }},
};

const tests = [];

for (const [type, { fn, config }] of Object.entries(GENERATORS)) {
  tests.push({ name: `${type}: generates valid output`, fn() {
    resetSeed(); setColorTheme('default');
    // Validate config
    const configErrors = validateConfig(type, config);
    assert(configErrors.length === 0, `config errors: ${configErrors.join('; ')}`);
    // Generate
    const result = fn(config);
    assert(result, 'no result');
    assert(result.elements, 'no elements');
    assert(result.elements.length > 0, 'empty elements');
    // Quality check
    const qIssues = checkQuality(result.elements);
    assert(qIssues.errors.length === 0, `quality errors: ${qIssues.errors.join('; ')}`);
    // Fidelity check
    const fErrors = checkFidelity(type, config, result.elements);
    assert(fErrors.length === 0, `fidelity errors: ${fErrors.join('; ')}`);
  }});

  // Test with each color theme
  tests.push({ name: `${type}: works with pastel theme`, fn() {
    resetSeed(); setColorTheme('pastel');
    const result = fn(config);
    assert(result.elements.length > 0);
    setColorTheme('default');
  }});
}

module.exports = tests;
