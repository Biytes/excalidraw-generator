#!/usr/bin/env node
/**
 * 批量生成 12 种图表的测试样本 + 渲染 PNG
 *
 * 用法:
 *   node scripts/test-round.js              → 生成 + 渲染全部 12 种
 *   node scripts/test-round.js --no-render  → 只生成 .excalidraw，不渲染 PNG
 *   node scripts/test-round.js gantt flowchart → 只跑指定类型
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { resetSeed } = require('../lib/elements');

const ROOT = path.join(__dirname, '..');
const EXC_DIR = path.join(ROOT, 'output', 'excalidraw');
const PNG_DIR = path.join(ROOT, 'output', 'png');
const RENDER_DIR = path.join(ROOT, 'render');

fs.mkdirSync(PNG_DIR, { recursive: true });

// ─── 12 种图表的测试 config ───
const CONFIGS = {
  gantt: { mod: 'gantt', fn: 'generateGantt', cfg: {
    title: 'Q2 产品迭代', subtitle: 'Product Sprint Plan', timeRange: ['2026-04-01','2026-06-30'], colorTheme: 'pastel',
    groups: [
      { name: '前端', color: 'blue', tasks: [
        { name: 'Vue3 迁移', start: '2026-04-01', end: '2026-04-25', status: 'active' },
        { name: '组件库升级', start: '2026-04-28', end: '2026-05-16' },
      ]},
      { name: '后端', color: 'green', tasks: [
        { name: 'API 重构', start: '2026-04-07', end: '2026-05-02' },
        { name: '性能优化', start: '2026-05-05', end: '2026-05-30' },
      ]},
      { name: '测试', color: 'orange', tasks: [
        { name: 'E2E 覆盖', start: '2026-05-12', end: '2026-06-06' },
        { name: 'UAT 验收', start: '2026-06-09', end: '2026-06-27' },
      ]},
    ],
  }},
  flowchart: { mod: 'flowchart', fn: 'generateFlowchart', cfg: {
    title: '订单处理流程', nodes: [
      { id: 's', label: '新订单', color: 'blue' },
      { id: 'pay', label: '支付成功?', type: 'diamond', color: 'orange' },
      { id: 'ship', label: '发货处理', color: 'green' },
      { id: 'fail', label: '支付失败通知', color: 'red' },
      { id: 'done', label: '订单完成', color: 'green' },
    ], edges: [
      { from: 's', to: 'pay' },
      { from: 'pay', to: 'ship', label: '是' },
      { from: 'pay', to: 'fail', label: '否' },
      { from: 'ship', to: 'done' },
    ],
  }},
  timeline: { mod: 'timeline', fn: 'generateTimeline', cfg: {
    title: '项目生命周期', phases: [
      { name: '需求调研', color: 'purple', start: '2026-03-01', end: '2026-03-15' },
      { name: '架构设计', color: 'blue', start: '2026-03-15', end: '2026-04-01' },
      { name: '核心开发', color: 'green', start: '2026-04-01', end: '2026-05-15' },
      { name: '测试上线', color: 'orange', start: '2026-05-15', end: '2026-06-01' },
    ],
  }},
  barchart: { mod: 'barchart', fn: 'generateBarchart', cfg: {
    title: '各模块代码行数', data: [
      { label: 'gantt.js', value: 720, color: 'blue' },
      { label: 'flowchart.js', value: 280, color: 'green' },
      { label: 'mindmap.js', value: 200, color: 'orange' },
      { label: 'components.js', value: 1260, color: 'purple' },
      { label: 'elements.js', value: 540, color: 'teal' },
      { label: 'layout.js', value: 850, color: 'red' },
    ],
  }},
  mindmap: { mod: 'mindmap', fn: 'generateMindmap', cfg: {
    title: '前端技术栈', colorTheme: 'ocean', root: { text: '前端', children: [
      { text: '框架', children: [{ text: 'Vue 3' }, { text: 'React 19' }, { text: 'Svelte 5' }] },
      { text: '构建', children: [{ text: 'Vite' }, { text: 'Turbopack' }] },
      { text: '状态管理', children: [{ text: 'Pinia' }, { text: 'Zustand' }] },
      { text: '测试', children: [{ text: 'Vitest' }, { text: 'Playwright' }] },
    ]},
  }},
  layered: { mod: 'layered', fn: 'generateLayered', cfg: {
    title: '系统架构分层', layers: [
      { name: '表现层', color: 'blue', items: [{ text: 'H5 App' }, { text: 'Web Portal' }, { text: '小程序' }] },
      { name: '业务层', color: 'green', items: [{ text: '订单服务' }, { text: '用户服务' }, { text: '支付服务' }] },
      { name: '基础设施', color: 'orange', items: [{ text: 'MySQL' }, { text: 'Redis' }, { text: 'Kafka' }] },
    ],
  }},
  milestone: { mod: 'milestone', fn: 'generateMilestone', cfg: {
    title: '2026 关键里程碑', items: [
      { name: '立项评审', date: '1月', color: 'blue' },
      { name: '技术方案确定', date: '2月', color: 'purple' },
      { name: 'Alpha 内测', date: '4月', color: 'orange' },
      { name: 'Beta 公测', date: '6月', color: 'green' },
      { name: '正式上线', date: '8月', color: 'red' },
    ],
  }},
  stepper: { mod: 'stepper', fn: 'generateStepper', cfg: {
    title: 'CI/CD 流水线', steps: [
      { title: 'Lint', desc: 'ESLint + Prettier', color: 'blue', status: 'done' },
      { title: 'Test', desc: 'Vitest 单元测试', color: 'blue', status: 'done' },
      { title: 'Build', desc: 'Vite 构建', color: 'green', status: 'done' },
      { title: 'Deploy', desc: '推送到 Staging', color: 'orange', status: 'active' },
      { title: 'Verify', desc: 'E2E 冒烟测试', color: 'gray', status: 'pending' },
    ],
  }},
  cardgrid: { mod: 'cardgrid', fn: 'generateCardgrid', cfg: {
    title: '技术选型对比', columns: 3, colorTheme: 'ocean', cards: [
      { title: 'Vue 3', tag: '推荐', color: 'green', bullets: ['组合式 API', '性能提升 2x', '生态完善'] },
      { title: 'React 19', tag: '备选', color: 'blue', bullets: ['Hooks 成熟', '社区最大', 'RSC 支持'] },
      { title: 'Svelte 5', tag: '观望', color: 'orange', bullets: ['编译时框架', '最小 bundle', '生态偏小'] },
    ],
  }},
  matrix: { mod: 'matrix', fn: 'generateMatrix', cfg: {
    title: '需求优先级矩阵', xAxis: { left: '低价值', right: '高价值' }, yAxis: { top: '低成本', bottom: '高成本' },
    quadrants: [
      { title: '立即做', color: 'green', items: ['性能优化', '缓存策略'] },
      { title: '快速试错', color: 'blue', items: ['A/B 测试', '新手引导'] },
      { title: '规划排期', color: 'orange', items: ['微服务拆分', '多语言'] },
      { title: '暂不投入', color: 'gray', items: ['区块链集成'] },
    ],
  }},
  table: { mod: 'table', fn: 'generateTable', cfg: {
    title: '框架性能对比', headers: ['指标', 'Vue 3', 'React 19', 'Svelte 5'],
    rows: [
      ['首屏加载', '1.2s', '1.5s', '0.8s'],
      ['Bundle 大小', '42KB', '56KB', '18KB'],
      ['内存占用', '中等', '较高', '最低'],
      ['学习曲线', '平缓', '中等', '简单'],
    ],
  }},
  profile: { mod: 'profile', fn: 'generateProfile', cfg: {
    title: '项目健康度报告', sections: [
      { title: '进度', type: 'stepper', steps: [
        { icon: '1', title: '需求', color: 'green' },
        { icon: '2', title: '开发', color: 'green' },
        { icon: '3', title: '测试', color: 'orange' },
        { icon: '4', title: '上线', color: 'gray' },
      ]},
      { title: '风险项', type: 'bullets', items: ['第三方 API 不稳定', '设计稿延期 3 天', '测试人力不足'] },
    ],
  }},
};

// ─── 解析参数 ───
const args = process.argv.slice(2);
const noRender = args.includes('--no-render');
const filterTypes = args.filter(a => !a.startsWith('--'));
const types = filterTypes.length > 0
  ? filterTypes.filter(t => CONFIGS[t])
  : Object.keys(CONFIGS);

if (filterTypes.length > 0) {
  const invalid = filterTypes.filter(t => !CONFIGS[t]);
  if (invalid.length) {
    console.error(`未知类型: ${invalid.join(', ')}\n可用: ${Object.keys(CONFIGS).join(', ')}`);
    process.exit(1);
  }
}

// ─── 生成 ───
console.log(`\n📊 Test Round — ${types.length} 种图表\n`);

let ok = 0, fail = 0;
const excFiles = [];

for (const type of types) {
  const { mod, fn, cfg } = CONFIGS[type];
  try {
    resetSeed();
    const generator = require(`../generators/${mod}`);
    const result = generator[fn](cfg);
    const excFile = path.join(EXC_DIR, `test-round-${type}.excalidraw`);
    fs.writeFileSync(excFile, JSON.stringify(result, null, 2));
    // 写 config JSON 供 verify-all --sync-gallery 扫描
    const cfgDir = path.join(ROOT, 'configs', type);
    fs.mkdirSync(cfgDir, { recursive: true });
    fs.writeFileSync(path.join(cfgDir, `test-round-${type}.json`), JSON.stringify(cfg, null, 2));
    excFiles.push({ type, excFile });
    console.log(`  ✓ ${type.padEnd(12)} ${result.elements.length} elements`);
    ok++;
  } catch (e) {
    console.log(`  ✗ ${type.padEnd(12)} ${e.message}`);
    fail++;
  }
}

console.log(`\n生成: ${ok} ok, ${fail} fail`);

// ─── 渲染 ───
if (!noRender && excFiles.length > 0) {
  console.log(`\n🎨 渲染 PNG...\n`);
  let renderOk = 0;
  for (const { type, excFile } of excFiles) {
    const pngFile = path.join(PNG_DIR, `${type}-test-round-${type}.png`);
    try {
      execFileSync('uv', ['run', 'python', 'render_excalidraw.py', excFile, '--output', pngFile, '--scale', '2'], {
        cwd: RENDER_DIR, timeout: 30000, stdio: 'pipe',
      });
      console.log(`  ✓ ${type.padEnd(12)} → ${path.relative(ROOT, pngFile)}`);
      renderOk++;
    } catch (e) {
      console.log(`  ✗ ${type.padEnd(12)} 渲染失败`);
    }
  }
  console.log(`\n渲染: ${renderOk}/${excFiles.length}`);
  console.log(`\n📁 输出目录: ${PNG_DIR}`);
}
