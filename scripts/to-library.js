#!/usr/bin/env node
/**
 * .excalidraw → .excalidrawlib 转换器
 *
 * Excalidraw Library 格式：
 *   {
 *     "type": "excalidrawlib",
 *     "version": 2,
 *     "source": "https://excalidraw.com",
 *     "libraryItems": [
 *       {
 *         "id": "unique-id",
 *         "status": "published",
 *         "elements": [...],
 *         "name": "Component Name",
 *         "created": 1710648000000
 *       }
 *     ]
 *   }
 *
 * 用法：
 *   node to-library.js <input.excalidraw> [output.excalidrawlib]
 *   node to-library.js --catalog [output.excalidrawlib]   → 将 catalog 中所有资产打包成一个库
 *   node to-library.js --dir <dir> [output.excalidrawlib] → 将目录中所有 .excalidraw 打包
 */

const fs = require('fs');
const path = require('path');

/**
 * 将一个 .excalidraw 文件的元素转换为 library item
 */
function toLibraryItem(name, elements) {
  // 生成稳定的 ID（基于名称）
  let hash = 0;
  for (const ch of name) hash = ((hash << 5) - hash + ch.charCodeAt(0)) | 0;
  const id = `lib_${Math.abs(hash).toString(36)}_${name.replace(/[^a-z0-9]/gi, '_')}`;

  return {
    id,
    status: 'published',
    elements,
    name,
    created: Date.now(),
  };
}

/**
 * 将多个 library items 包装成 .excalidrawlib 格式
 */
function wrapLibrary(items) {
  return {
    type: 'excalidrawlib',
    version: 2,
    source: 'https://excalidraw.com',
    libraryItems: items,
  };
}

/**
 * 从 .excalidraw 文件读取元素
 */
function readExcalidraw(filePath) {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  return data.elements || [];
}

// ─── CLI ───
if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.includes('--catalog')) {
    // 模式 1：从 catalog 打包
    const catalogPath = path.join(__dirname, '..', 'assets', 'catalog.json');
    if (!fs.existsSync(catalogPath)) {
      console.error('catalog.json not found. Run: node scripts/catalog.js init');
      process.exit(1);
    }
    const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf-8'));
    const baseDir = path.join(__dirname, '..');
    const items = [];

    catalog.assets.forEach(asset => {
      const fp = path.join(baseDir, asset.file);
      if (!fs.existsSync(fp)) {
        console.warn(`  SKIP (not found): ${asset.file}`);
        return;
      }
      const elements = readExcalidraw(fp);
      items.push(toLibraryItem(asset.name, elements));
    });

    const outputIdx = args.indexOf('--catalog') + 1;
    const output = args[outputIdx] && !args[outputIdx].startsWith('--')
      ? args[outputIdx]
      : path.join(baseDir, 'assets', 'library.excalidrawlib');

    fs.writeFileSync(output, JSON.stringify(wrapLibrary(items), null, 2));
    console.log(`  Library: ${items.length} items → ${output}`);

  } else if (args.includes('--dir')) {
    // 模式 2：从目录打包
    const dirIdx = args.indexOf('--dir') + 1;
    const dir = args[dirIdx];
    if (!dir || !fs.existsSync(dir)) {
      console.error(`Directory not found: ${dir}`);
      process.exit(1);
    }

    const files = fs.readdirSync(dir).filter(f => f.endsWith('.excalidraw'));
    const items = files.map(f => {
      const elements = readExcalidraw(path.join(dir, f));
      return toLibraryItem(f.replace('.excalidraw', ''), elements);
    });

    const output = args[dirIdx + 1] && !args[dirIdx + 1].startsWith('--')
      ? args[dirIdx + 1]
      : path.join(dir, 'library.excalidrawlib');

    fs.writeFileSync(output, JSON.stringify(wrapLibrary(items), null, 2));
    console.log(`  Library: ${items.length} items → ${output}`);

  } else if (args[0] && !args[0].startsWith('--')) {
    // 模式 3：单文件转换
    const input = args[0];
    if (!fs.existsSync(input)) {
      console.error(`Not found: ${input}`);
      process.exit(1);
    }

    const name = path.basename(input, '.excalidraw');
    const elements = readExcalidraw(input);
    const item = toLibraryItem(name, elements);
    const lib = wrapLibrary([item]);

    const output = args[1] || input.replace('.excalidraw', '.excalidrawlib');
    fs.writeFileSync(output, JSON.stringify(lib, null, 2));
    console.log(`  ${name}: ${elements.length} elements → ${output}`);

  } else {
    console.log('Usage:');
    console.log('  node to-library.js <file.excalidraw> [output.excalidrawlib]');
    console.log('  node to-library.js --catalog [output.excalidrawlib]');
    console.log('  node to-library.js --dir <dir> [output.excalidrawlib]');
  }
}

module.exports = { toLibraryItem, wrapLibrary, readExcalidraw };
