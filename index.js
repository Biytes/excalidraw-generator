/**
 * Excalidraw Generators — Public API
 *
 * Path B entry point: programmatic access to atoms, components, and generators
 */

// Atoms
const elements = require('./lib/elements');
const position = require('./lib/position');
const topology = require('./lib/topology');
const palettes = require('./lib/palettes');
const organic = require('./lib/organic');

// Components
const components = require('./lib/components');

// Generators
const { generateGantt } = require('./generators/gantt');
const { generateFlowchart } = require('./generators/flowchart');
const { generateTimeline } = require('./generators/timeline');
const { generateBarchart } = require('./generators/barchart');
const { generateMindmap } = require('./generators/mindmap');
const { generateLayered } = require('./generators/layered');
const { generateMilestone } = require('./generators/milestone');
const { generateStepper } = require('./generators/stepper');
const { generateCardgrid } = require('./generators/cardgrid');
const { generateMatrix } = require('./generators/matrix');
const { generateTable } = require('./generators/table');
const { generateProfile } = require('./generators/profile');

// Validation
const { validateConfig, suggestImprovements } = require('./lib/validate');
const { checkFidelity, checkQuality } = require('./lib/validate-output');

module.exports = {
  // Atoms
  ...elements,
  // Position
  position,
  // Topology
  topology,
  // Palettes
  palettes,
  // Organic
  organic,
  // Components
  components,
  // Generators
  generators: {
    gantt: generateGantt,
    flowchart: generateFlowchart,
    timeline: generateTimeline,
    barchart: generateBarchart,
    mindmap: generateMindmap,
    layered: generateLayered,
    milestone: generateMilestone,
    stepper: generateStepper,
    cardgrid: generateCardgrid,
    matrix: generateMatrix,
    table: generateTable,
    profile: generateProfile,
  },
  // Validation
  validateConfig,
  suggestImprovements,
  checkFidelity,
  checkQuality,
};
