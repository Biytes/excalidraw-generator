#!/usr/bin/env node
/**
 * E2E 验证脚本 — 一键跑完全链路
 *
 * 流程：扫描 configs → validate → generate → fidelity/quality check → 写 excalidraw → 检查 PNG
 *
 * 用法：
 *   node scripts/verify-all.js                  # 全量验证
 *   node scripts/verify-all.js --quick           # 只生成，跳过 quality 检查
 *   node scripts/verify-all.js --type gantt      # 只跑指定 type
 *   node scripts/verify-all.js --render          # 渲染缺失的 PNG
 *   node scripts/verify-all.js --sync-gallery    # 同步 gallery.html
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BASE = path.join(__dirname, '..');
const CONFIGS_DIR = path.join(BASE, 'configs');
const OUTPUT_EXCALIDRAW = path.join(BASE, 'output', 'excalidraw');
const OUTPUT_PNG = path.join(BASE, 'output', 'png');
const GALLERY_PATH = path.join(BASE, 'output', 'gallery.html');

// ─── 复用现有模块 ───
const { validateConfig, suggestImprovements } = require(path.join(BASE, 'lib/validate'));
const { checkFidelity, checkQuality } = require(path.join(BASE, 'lib/validate-output'));
const { resetSeed, setStyle, setTheme, setColorTheme } = require(path.join(BASE, 'lib/elements'));

// ─── Generator 注册表（跟 mcp-server 保持同步）───
const GENERATORS = {
  gantt:     { fn: require(path.join(BASE, 'generators/gantt')).generateGantt,         summary: c => `${c.groups.length} groups, ${c.groups.reduce((n, g) => n + g.tasks.length, 0)} tasks` },
  timeline:  { fn: require(path.join(BASE, 'generators/timeline')).generateTimeline,   summary: c => `${c.phases.length} phases` },
  flowchart: { fn: require(path.join(BASE, 'generators/flowchart')).generateFlowchart, summary: c => `${c.nodes.length} nodes, ${c.edges.length} edges` },
  layered:   { fn: require(path.join(BASE, 'generators/layered')).generateLayered,     summary: c => `${c.layers.length} layers` },
  barchart:  { fn: require(path.join(BASE, 'generators/barchart')).generateBarchart,   summary: c => `${c.bars.length} bars` },
  mindmap:   { fn: require(path.join(BASE, 'generators/mindmap')).generateMindmap,     summary: () => '' },
  milestone: { fn: require(path.join(BASE, 'generators/milestone')).generateMilestone, summary: c => `${c.items.length} items` },
  stepper:   { fn: require(path.join(BASE, 'generators/stepper')).generateStepper,     summary: c => `${c.steps.length} steps` },
  cardgrid:  { fn: require(path.join(BASE, 'generators/cardgrid')).generateCardgrid,   summary: c => `${c.cards.length} cards` },
  matrix:    { fn: require(path.join(BASE, 'generators/matrix')).generateMatrix,       summary: c => `${c.quadrants.length} quadrants` },
  table:     { fn: require(path.join(BASE, 'generators/table')).generateTable,         summary: c => `${c.columns.length} cols x ${c.rows.length} rows` },
  profile:   { fn: require(path.join(BASE, 'generators/profile')).generateProfile,     summary: c => `${c.sections.length} sections` },
};

// ─── 参数解析 ───
const args = process.argv.slice(2);
const FLAG_QUICK = args.includes('--quick');
const FLAG_RENDER = args.includes('--render') || args.includes('--force-render');
const FLAG_FORCE_RENDER = args.includes('--force-render');
const FLAG_SYNC = args.includes('--sync-gallery');
const typeIdx = args.indexOf('--type');
const FILTER_TYPE = typeIdx >= 0 ? args[typeIdx + 1] : null;

// ─── 扫描 configs ───
function scanConfigs() {
  const results = [];
  const types = fs.readdirSync(CONFIGS_DIR).filter(d =>
    fs.statSync(path.join(CONFIGS_DIR, d)).isDirectory()
  );
  for (const type of types) {
    if (FILTER_TYPE && type !== FILTER_TYPE) continue;
    const dir = path.join(CONFIGS_DIR, type);
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
    for (const f of files) {
      results.push({
        type,
        name: f.replace('.json', ''),
        configPath: path.join(dir, f),
        outName: `${type}-${f.replace('.json', '')}`,
      });
    }
  }
  return results;
}

// ─── 单个 config 验证 ───
function verifyOne(entry) {
  const { type, name, configPath, outName } = entry;
  const result = { type, name, outName, status: 'pass', elements: 0, errors: [], warnings: [], suggestions: [] };

  // 读 config
  let config;
  try {
    config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  } catch (e) {
    result.status = 'fail';
    result.errors.push(`JSON parse error: ${e.message}`);
    return result;
  }

  // 1. validate config
  const configErrors = validateConfig(type, config);
  if (configErrors.length) {
    result.status = 'fail';
    result.errors.push(...configErrors.map(e => `[validate] ${e}`));
    return result;
  }

  // 2. suggestions
  const suggestions = suggestImprovements(type, config);
  result.suggestions = suggestions;

  // 3. generate
  resetSeed();
  if (config.style) setStyle(config.style);
  if (config.theme) setTheme(config.theme);
  if (typeof setColorTheme === 'function') setColorTheme(config.colorTheme || 'default');

  const gen = GENERATORS[type];
  if (!gen) {
    result.status = 'fail';
    result.errors.push(`Unknown generator type: ${type}`);
    return result;
  }

  let excalidraw;
  try {
    excalidraw = gen.fn(config);
  } catch (e) {
    result.status = 'fail';
    result.errors.push(`[generate] ${e.message}`);
    return result;
  }

  result.elements = excalidraw.elements.length;

  // 4. fidelity + quality
  const fidelityErrors = checkFidelity(type, config, excalidraw.elements);
  if (fidelityErrors.length) {
    result.status = 'fail';
    result.errors.push(...fidelityErrors.map(e => `[fidelity] ${e}`));
  }

  if (!FLAG_QUICK) {
    const quality = checkQuality(excalidraw.elements);
    if (quality.errors.length) {
      result.status = 'fail';
      result.errors.push(...quality.errors.map(e => `[quality] ${e}`));
    }
    result.warnings.push(...quality.warnings);
  }

  // 5. write excalidraw
  if (result.status === 'pass') {
    if (!fs.existsSync(OUTPUT_EXCALIDRAW)) fs.mkdirSync(OUTPUT_EXCALIDRAW, { recursive: true });
    const outPath = path.join(OUTPUT_EXCALIDRAW, `${outName}.excalidraw`);
    fs.writeFileSync(outPath, JSON.stringify(excalidraw, null, 2));
  }

  // 6. check PNG
  const pngPath = path.join(OUTPUT_PNG, `${outName}.png`);
  result.hasPng = fs.existsSync(pngPath);

  // 7. store config metadata for gallery sync
  result.config = config;

  return result;
}

// ─── 渲染缺失 PNG ───
function renderMissing(results) {
  const toRender = FLAG_FORCE_RENDER
    ? results.filter(r => r.status === 'pass')
    : results.filter(r => r.status === 'pass' && !r.hasPng);
  if (!toRender.length) {
    console.log('\n  All PNGs present');
    return;
  }
  const label = FLAG_FORCE_RENDER ? 'Re-rendering' : 'Rendering';
  console.log(`\n  ${label} ${toRender.length} PNGs...`);
  for (const r of toRender) {
    const input = path.join(OUTPUT_EXCALIDRAW, `${r.outName}.excalidraw`);
    const output = path.join(OUTPUT_PNG, `${r.outName}.png`);
    try {
      execSync(`cd "${path.join(BASE, 'render')}" && uv run python render_excalidraw.py "${input}" --output "${output}"`, { stdio: 'pipe' });
      console.log(`    ✓ ${r.outName}.png`);
      r.hasPng = true;
    } catch (e) {
      console.error(`    ✗ ${r.outName}.png: ${e.message.split('\n')[0]}`);
    }
  }
}

// ─── Gallery 同步 ───
function syncGallery(results) {
  const passed = results.filter(r => r.status === 'pass');
  if (!passed.length) return;

  // 构建 fileTags
  const fileTags = {};
  const verifyFiles = [];
  for (const r of passed) {
    const c = r.config;
    const complexity = r.elements > 100 ? 'complex' : r.elements > 40 ? 'medium' : 'simple';
    const style = c.style || 'sketch';
    const theme = c.theme || 'light';
    // 简单判断语言：标题含中文 → chinese
    const lang = /[\u4e00-\u9fff]/.test(c.title || '') ? 'chinese' : 'english';
    fileTags[r.outName] = { complexity, style, theme, lang, elements: r.elements };
    verifyFiles.push(r.outName);
  }

  // 排序
  verifyFiles.sort();

  // 生成 JS 代码
  const tagsCode = Object.entries(fileTags)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `  '${k}': ${JSON.stringify(v).replace(/"/g, "'")}`)
    .join(',\n');

  const filesCode = verifyFiles.map(f => `  '${f}'`).join(',\n');

  const autoBlock = `// === AUTO-GENERATED: DO NOT EDIT MANUALLY === AUTO-START
const fileTags = {
${tagsCode},
};

const verifyFiles = [
${filesCode},
];
// === AUTO-END`;

  // ─── 生成 sidebar config 组（每个 type 一组，按 type 顺序）───
  const TYPE_COLORS = {
    gantt:     '#4dabf7',
    mindmap:   '#69db7c',
    timeline:  '#63e6be',
    milestone: '#a9e34b',
    stepper:   '#ffd43b',
    flowchart: '#f783ac',
    barchart:  '#ffa94d',
    table:     '#e599f7',
    matrix:    '#74c0fc',
    cardgrid:  '#ff8787',
    profile:   '#66d9e8',
    layered:   '#c0eb75',
  };
  const TYPE_ORDER = Object.keys(TYPE_COLORS);

  // 只输出有 config 的 type
  const activeTypes = TYPE_ORDER.filter(t => passed.some(r => r.type === t));

  // 分离 test-round 条目
  const testRoundItems = passed.filter(r => r.name.startsWith('test-round-'));
  const normalPassed = passed.filter(r => !r.name.startsWith('test-round-'));

  const configGroupsCode = activeTypes.map(type => {
    const color = TYPE_COLORS[type] || '#888';
    const label = `Config — ${type.charAt(0).toUpperCase() + type.slice(1)}`;
    const items = normalPassed
      .filter(r => r.type === type)
      .sort((a, b) => a.outName.localeCompare(b.outName))
      .map(r => {
        const gen = GENERATORS[r.type];
        let summary = '';
        try { summary = gen && gen.summary ? gen.summary(r.config) : ''; } catch (_) {}
        const desc = `${r.config.title || r.name}${summary ? ' — ' + summary : ''}`;
        return `    { name: '${r.outName}', desc: '${desc.replace(/'/g, "\\'")}' }`;
      })
      .join(',\n');
    if (!items) return null;
    return `  { key: 'cfg-${type}', label: '${label}', color: '${color}', items: [\n${items},\n  ]}`;
  }).filter(Boolean).join(',\n');

  // Test Round 独立分组
  let testRoundGroupCode = '';
  if (testRoundItems.length > 0) {
    const trItems = testRoundItems
      .sort((a, b) => a.outName.localeCompare(b.outName))
      .map(r => {
        const desc = `${r.type} — ${r.config.title || r.name}`;
        return `    { name: '${r.outName}', desc: '${desc.replace(/'/g, "\\'")}' }`;
      })
      .join(',\n');
    testRoundGroupCode = `,\n  { key: 'test-round', label: 'Test Round', color: '#ff922b', items: [\n${trItems},\n  ]}`;
  }

  const configBlock = `// === AUTO-CONFIG-START\n${configGroupsCode}${testRoundGroupCode},\n  // === AUTO-CONFIG-END`;

  // 读 gallery.html
  let html = fs.readFileSync(GALLERY_PATH, 'utf-8');

  // 同步 fileTags + verifyFiles
  const autoRe = /\/\/ === AUTO-GENERATED:.*AUTO-START[\s\S]*?\/\/ === AUTO-END/;
  if (autoRe.test(html)) {
    html = html.replace(autoRe, autoBlock);
  } else {
    const oldRe = /const fileTags = \{[\s\S]*?\};\s*\nconst verifyFiles = \[[\s\S]*?\];/;
    if (oldRe.test(html)) {
      html = html.replace(oldRe, autoBlock);
    } else {
      console.error('  ✗ Cannot locate fileTags/verifyFiles in gallery.html');
      return;
    }
  }

  // 同步 sidebar config 组
  const configRe = /\/\/ === AUTO-CONFIG-START[\s\S]*?\/\/ === AUTO-CONFIG-END/;
  if (configRe.test(html)) {
    html = html.replace(configRe, configBlock);
  } else {
    console.error('  ✗ Cannot locate AUTO-CONFIG markers in gallery.html');
  }

  fs.writeFileSync(GALLERY_PATH, html);
  console.log(`\n  ✓ gallery.html synced: ${verifyFiles.length} files, ${activeTypes.length} sidebar groups`);
}

// ─── 主流程 ───
function main() {
  const t0 = Date.now();
  console.log(`\n  Excalidraw E2E Verify${FILTER_TYPE ? ` (type: ${FILTER_TYPE})` : ''}${FLAG_QUICK ? ' [quick]' : ''}\n`);

  const entries = scanConfigs();
  if (!entries.length) {
    console.log('  No configs found');
    process.exit(0);
  }

  const results = entries.map(e => verifyOne(e));

  // ─── 报告 ───
  const byType = {};
  for (const r of results) {
    if (!byType[r.type]) byType[r.type] = { pass: 0, fail: 0, total: 0 };
    byType[r.type].total++;
    byType[r.type][r.status]++;
  }

  // 逐条输出
  for (const r of results) {
    const icon = r.status === 'pass' ? '✓' : '✗';
    const pngIcon = r.hasPng ? '' : ' [no PNG]';
    const warnStr = r.warnings.length ? ` ⚠${r.warnings.length}` : '';
    console.log(`  ${icon} ${r.outName}: ${r.elements} elements${warnStr}${pngIcon}`);
    if (r.errors.length) {
      r.errors.forEach(e => console.error(`    ${e}`));
    }
  }

  // 汇总
  console.log('\n  ─── Summary ───');
  const totalPass = results.filter(r => r.status === 'pass').length;
  const totalFail = results.filter(r => r.status === 'fail').length;
  const missingPng = results.filter(r => r.status === 'pass' && !r.hasPng).length;

  for (const [type, counts] of Object.entries(byType).sort(([a], [b]) => a.localeCompare(b))) {
    const icon = counts.fail ? '✗' : '✓';
    console.log(`  ${icon} ${type}: ${counts.pass}/${counts.total} pass`);
  }

  console.log(`\n  Total: ${totalPass} pass, ${totalFail} fail, ${missingPng} missing PNG`);
  console.log(`  Time: ${Date.now() - t0}ms\n`);

  // 可选：渲染
  if (FLAG_RENDER) renderMissing(results);

  // 可选：同步 gallery
  if (FLAG_SYNC) syncGallery(results);

  // 退出码
  if (totalFail > 0) process.exitCode = 1;
}

main();
