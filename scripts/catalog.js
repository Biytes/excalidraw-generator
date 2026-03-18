#!/usr/bin/env node
/**
 * 资产目录管理 — catalog.json CRUD
 *
 * 用法：
 *   node catalog.js add <file.excalidraw> --tags "arch,component" --desc "描述"
 *   node catalog.js list [--tag <tag>] [--type <type>]
 *   node catalog.js search <keyword>
 *   node catalog.js remove <name>
 *   node catalog.js init    → 创建空 catalog.json
 *
 * catalog.json 格式：
 *   {
 *     "version": 1,
 *     "assets": [
 *       {
 *         "name": "stepper-onboarding",
 *         "file": "output/excalidraw/stepper-onboarding.excalidraw",
 *         "type": "stepper",
 *         "tags": ["onboarding", "steps"],
 *         "desc": "5-step onboarding flow",
 *         "elements": 29,
 *         "created": "2026-03-17",
 *         "modified": "2026-03-17"
 *       }
 *     ]
 *   }
 */

const fs = require('fs');
const path = require('path');

const CATALOG_PATH = path.join(__dirname, '..', 'assets', 'catalog.json');

function loadCatalog() {
  if (!fs.existsSync(CATALOG_PATH)) return { version: 1, assets: [] };
  return JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8'));
}

function saveCatalog(catalog) {
  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2));
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

// ─── Commands ───

function init() {
  if (fs.existsSync(CATALOG_PATH)) {
    console.log(`  catalog.json already exists (${loadCatalog().assets.length} assets)`);
    return;
  }
  saveCatalog({ version: 1, assets: [] });
  console.log('  Created empty catalog.json');
}

function add(filePath, opts) {
  if (!filePath || !fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }

  const catalog = loadCatalog();
  const excalidraw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  const name = path.basename(filePath, '.excalidraw');

  // 自动推测 type（从文件名前缀）
  const typeMatch = name.match(/^(\w+)-/);
  const type = typeMatch ? typeMatch[1] : 'unknown';

  // 相对路径（相对于项目根）
  const baseDir = path.join(__dirname, '..');
  const relPath = path.relative(baseDir, path.resolve(filePath));

  // 去重
  const existing = catalog.assets.findIndex(a => a.name === name);
  const entry = {
    name,
    file: relPath,
    type,
    tags: opts.tags ? opts.tags.split(',').map(t => t.trim()) : [],
    desc: opts.desc || '',
    elements: excalidraw.elements ? excalidraw.elements.length : 0,
    created: existing >= 0 ? catalog.assets[existing].created : today(),
    modified: today(),
  };

  if (existing >= 0) {
    catalog.assets[existing] = entry;
    console.log(`  Updated: ${name}`);
  } else {
    catalog.assets.push(entry);
    console.log(`  Added: ${name} (${entry.elements} elements, type=${type})`);
  }

  saveCatalog(catalog);
}

function list(opts) {
  const catalog = loadCatalog();
  let assets = catalog.assets;

  if (opts.tag) {
    assets = assets.filter(a => a.tags.includes(opts.tag));
  }
  if (opts.type) {
    assets = assets.filter(a => a.type === opts.type);
  }

  if (!assets.length) {
    console.log('  No assets found');
    return;
  }

  console.log(`  ${assets.length} asset(s):\n`);
  assets.forEach(a => {
    const tags = a.tags.length ? ` [${a.tags.join(', ')}]` : '';
    console.log(`  ${a.name}  (${a.type}, ${a.elements} els)${tags}`);
    if (a.desc) console.log(`    ${a.desc}`);
  });
}

function search(keyword) {
  const catalog = loadCatalog();
  const kw = keyword.toLowerCase();
  const matches = catalog.assets.filter(a =>
    a.name.toLowerCase().includes(kw) ||
    a.desc.toLowerCase().includes(kw) ||
    a.tags.some(t => t.toLowerCase().includes(kw)) ||
    a.type.toLowerCase().includes(kw)
  );

  if (!matches.length) {
    console.log(`  No matches for "${keyword}"`);
    return;
  }

  console.log(`  ${matches.length} match(es) for "${keyword}":\n`);
  matches.forEach(a => {
    console.log(`  ${a.name}  (${a.type}) — ${a.desc || 'no description'}`);
  });
}

function remove(name) {
  const catalog = loadCatalog();
  const idx = catalog.assets.findIndex(a => a.name === name);
  if (idx < 0) {
    console.error(`  Not found in catalog: ${name}`);
    process.exit(1);
  }
  catalog.assets.splice(idx, 1);
  saveCatalog(catalog);
  console.log(`  Removed: ${name}`);
}

// ─── CLI ───
if (require.main === module) {
  const args = process.argv.slice(2);
  const cmd = args[0];

  // 简单的 flag 解析
  function getFlag(name) {
    const idx = args.indexOf(`--${name}`);
    if (idx >= 0 && idx + 1 < args.length) return args[idx + 1];
    return null;
  }

  switch (cmd) {
    case 'init':
      init();
      break;
    case 'add':
      add(args[1], { tags: getFlag('tags'), desc: getFlag('desc') });
      break;
    case 'list':
      list({ tag: getFlag('tag'), type: getFlag('type') });
      break;
    case 'search':
      search(args[1] || '');
      break;
    case 'remove':
      remove(args[1]);
      break;
    default:
      console.log('Usage: node catalog.js <init|add|list|search|remove> [args]');
      console.log('  init                          — Create empty catalog');
      console.log('  add <file> [--tags t1,t2] [--desc "..."]  — Add/update asset');
      console.log('  list [--tag t] [--type t]     — List assets');
      console.log('  search <keyword>              — Search assets');
      console.log('  remove <name>                 — Remove from catalog');
  }
}

module.exports = { loadCatalog, saveCatalog, add, list, search, remove, init };
