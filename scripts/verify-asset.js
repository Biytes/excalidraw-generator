#!/usr/bin/env node
/**
 * 资产验证器 — 检查 .excalidraw 文件的格式合法性
 *
 * 检查项：
 * 1. JSON 格式合法
 * 2. 有 type: "excalidraw" 和 elements 数组
 * 3. 每个元素有 id, type, x, y
 * 4. 元素 ID 唯一（不重复）
 * 5. groupIds 引用合法（被引用的 groupId 存在于至少 2 个元素中）
 * 6. containerId / boundElements 交叉引用一致
 *
 * 用法：
 *   node verify-asset.js <file.excalidraw>           → 验证单个文件
 *   node verify-asset.js --all                        → 验证 output/excalidraw/ 下全部
 *   node verify-asset.js --catalog                    → 验证 catalog 中所有资产
 */

const fs = require('fs');
const path = require('path');

const REQUIRED_FIELDS = ['id', 'type', 'x', 'y'];
const ELEMENT_TYPES = new Set([
  'rectangle', 'ellipse', 'diamond', 'line', 'arrow', 'text',
  'freedraw', 'image', 'frame',
]);

function verify(filePath) {
  const issues = [];
  const warnings = [];

  // 1. JSON parse
  let data;
  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (e) {
    return { file: filePath, pass: false, issues: [`JSON parse error: ${e.message}`], warnings: [] };
  }

  // 2. Top-level structure
  if (data.type !== 'excalidraw') {
    issues.push('Missing type: "excalidraw"');
  }
  if (!Array.isArray(data.elements)) {
    issues.push('Missing or invalid elements array');
    return { file: filePath, pass: false, issues, warnings };
  }

  const elements = data.elements;

  // 3. Element required fields
  elements.forEach((el, i) => {
    REQUIRED_FIELDS.forEach(f => {
      if (el[f] === undefined || el[f] === null) {
        issues.push(`elements[${i}] (${el.id || 'no-id'}): missing ${f}`);
      }
    });
    if (el.type && !ELEMENT_TYPES.has(el.type)) {
      warnings.push(`elements[${i}] (${el.id}): unknown type "${el.type}"`);
    }
  });

  // 4. ID uniqueness
  const idSet = new Set();
  const duplicateIds = [];
  elements.forEach(el => {
    if (el.id) {
      if (idSet.has(el.id)) duplicateIds.push(el.id);
      idSet.add(el.id);
    }
  });
  if (duplicateIds.length) {
    issues.push(`Duplicate IDs: ${duplicateIds.join(', ')}`);
  }

  // 5. groupIds 一致性
  const groupUsage = {};  // groupId → count
  elements.forEach(el => {
    if (Array.isArray(el.groupIds)) {
      el.groupIds.forEach(gid => {
        groupUsage[gid] = (groupUsage[gid] || 0) + 1;
      });
    }
  });
  Object.entries(groupUsage).forEach(([gid, count]) => {
    if (count === 1) {
      warnings.push(`groupId "${gid}" used by only 1 element (groups should have 2+)`);
    }
  });

  // 6. containerId / boundElements 交叉引用
  elements.forEach(el => {
    if (el.containerId) {
      const container = elements.find(e => e.id === el.containerId);
      if (!container) {
        warnings.push(`${el.id}: containerId "${el.containerId}" not found`);
      } else if (container.boundElements) {
        const bound = container.boundElements.find(b => b.id === el.id);
        if (!bound) {
          warnings.push(`${el.id}: containerId="${el.containerId}" but container doesn't list it in boundElements`);
        }
      }
    }
  });

  const pass = issues.length === 0;
  return { file: filePath, pass, issues, warnings, elementCount: elements.length };
}

function printResult(result) {
  const status = result.pass ? 'PASS' : 'FAIL';
  const icon = result.pass ? '\u2713' : '\u2717';
  console.log(`  ${icon} ${path.basename(result.file)} — ${status} (${result.elementCount || 0} elements)`);

  result.issues.forEach(i => console.log(`    ERROR: ${i}`));
  result.warnings.forEach(w => console.log(`    WARN:  ${w}`));
}

// ─── CLI ───
if (require.main === module) {
  const args = process.argv.slice(2);

  let files = [];

  if (args.includes('--all')) {
    const outputDir = path.join(__dirname, '..', 'output', 'excalidraw');
    if (fs.existsSync(outputDir)) {
      files = fs.readdirSync(outputDir)
        .filter(f => f.endsWith('.excalidraw'))
        .map(f => path.join(outputDir, f));
    }
  } else if (args.includes('--catalog')) {
    const catalogPath = path.join(__dirname, '..', 'assets', 'catalog.json');
    if (fs.existsSync(catalogPath)) {
      const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf-8'));
      const baseDir = path.join(__dirname, '..');
      files = catalog.assets
        .map(a => path.join(baseDir, a.file))
        .filter(f => fs.existsSync(f));
    }
  } else if (args[0] && !args[0].startsWith('--')) {
    files = [args[0]];
  } else {
    console.log('Usage:');
    console.log('  node verify-asset.js <file.excalidraw>');
    console.log('  node verify-asset.js --all');
    console.log('  node verify-asset.js --catalog');
    process.exit(0);
  }

  if (!files.length) {
    console.log('  No files to verify');
    process.exit(0);
  }

  console.log(`\n  Verifying ${files.length} file(s)...\n`);
  let passed = 0;
  let failed = 0;

  files.forEach(f => {
    const result = verify(f);
    printResult(result);
    if (result.pass) passed++; else failed++;
  });

  console.log(`\n  Result: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

module.exports = { verify };
