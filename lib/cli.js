/**
 * Excalidraw CLI 模板 — 12 个 generator 共享的 CLI 入口
 *
 * 提取自：所有 generator 的 `if (require.main === module)` 块（重复 12 次）
 *
 * 用法：
 *   const { runGenerator } = require('../lib/cli');
 *   // 在 generator 的 CLI 块中：
 *   runGenerator('stepper', generateStepper, config => `${config.steps.length} steps`);
 *
 * 行为：
 *   node generator.js            → 渲染 configs/{type}/ 下所有 .json
 *   node generator.js name       → 渲染 configs/{type}/{name}.json
 *   node generator.js /path.json → 渲染指定路径的 .json
 */

const fs = require('fs');
const path = require('path');
const { validateConfig, suggestImprovements } = require('./validate');
const { checkFidelity, checkQuality } = require('./validate-output');
const { setColorTheme } = require('./elements');

/**
 * @param {string} type - generator 类型名（如 'stepper', 'gantt'）
 * @param {Function} generateFn - 生成函数，接收 config 返回 excalidraw JSON
 * @param {Function} [summaryFn] - 摘要函数，接收 config 返回额外描述（如 '5 steps'）
 */
function runGenerator(type, generateFn, summaryFn) {
  const baseDir = path.join(__dirname, '..');
  const configsDir = path.join(baseDir, 'configs', type);
  const outputDir = path.join(baseDir, 'output', 'excalidraw');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const arg = process.argv[2];
  let files = [];

  if (!arg) {
    // 无参数：渲染该类型的所有配置
    if (!fs.existsSync(configsDir)) {
      console.log(`  No ${type} configs`);
      process.exit(0);
    }
    files = fs.readdirSync(configsDir)
      .filter(f => f.endsWith('.json'))
      .map(f => ({ name: f.replace('.json', ''), path: path.join(configsDir, f) }));
  } else if (fs.existsSync(arg)) {
    // 完整路径
    files = [{ name: path.basename(arg, '.json'), path: arg }];
  } else if (fs.existsSync(path.join(configsDir, `${arg}.json`))) {
    // 短名称
    files = [{ name: arg, path: path.join(configsDir, `${arg}.json`) }];
  } else {
    console.error(`Not found: ${arg}`);
    process.exit(1);
  }

  files.forEach(({ name, path: fp }) => {
    const config = JSON.parse(fs.readFileSync(fp, 'utf-8'));

    // 入口校验：config 字段合法性
    const configErrors = validateConfig(type, config);
    if (configErrors.length) {
      console.error(`  ❌ ${type}-${name}: Config validation failed:`);
      configErrors.forEach(e => console.error(`     ${e}`));
      process.exitCode = 1;
      return;
    }

    // 配色主题（每个 config 独立，先 reset 再设置）
    setColorTheme(config.colorTheme || 'default');

    // 最佳实践建议（不阻断，打印供调用方 AI 参考）
    const suggestions = suggestImprovements(type, config);
    if (suggestions.length) {
      console.warn(`  💡 ${type}-${name}: ${suggestions.length} 条建议:`);
      suggestions.forEach(s => console.warn(`     ${s}`));
    }

    const result = generateFn(config);

    // 出口校验：fidelity + quality
    const fidelityErrors = checkFidelity(type, config, result.elements);
    const qualityIssues = checkQuality(result.elements);
    if (fidelityErrors.length || qualityIssues.errors.length) {
      console.error(`  ❌ ${type}-${name}: Output validation failed:`);
      [...fidelityErrors, ...qualityIssues.errors].forEach(e => console.error(`     ${e}`));
      process.exitCode = 1;
      return;
    }

    const out = path.join(outputDir, `${type}-${name}.excalidraw`);
    fs.writeFileSync(out, JSON.stringify(result, null, 2));

    const warnStr = qualityIssues.warnings.length ? ` ⚠️${qualityIssues.warnings.length}` : '';
    const extra = summaryFn ? `, ${summaryFn(config)}` : '';
    console.log(`  ${type}-${name}: ${result.elements.length} elements${extra}${warnStr}`);
  });
}

module.exports = { runGenerator };
