#!/usr/bin/env node
/**
 * 从 Excalidraw 仓库下载字体 woff2 → 转为 TTF，存入 fonts/
 *
 * 字体映射：
 *   fontFamily=1 → Virgil (手写体)
 *   fontFamily=2 → Helvetica (用 Liberation Sans 替代，指标兼容)
 *   fontFamily=3 → Cascadia Code (等宽)
 *
 * 所有字体均为 SIL OFL 1.1 许可，可自由 bundle
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const FONTS_DIR = path.join(__dirname, '..', 'fonts');

// Excalidraw GitHub raw URLs (main branch)
const FONT_SOURCES = [
  {
    name: 'Virgil-Regular',
    url: 'https://raw.githubusercontent.com/excalidraw/excalidraw/master/packages/excalidraw/fonts/Virgil/Virgil-Regular.woff2',
    fontFamily: 1,
  },
  {
    name: 'LiberationSans-Regular',
    url: 'https://raw.githubusercontent.com/excalidraw/excalidraw/master/packages/excalidraw/fonts/Liberation/LiberationSans-Regular.woff2',
    fontFamily: 2,
  },
  {
    name: 'CascadiaCode-Regular',
    url: 'https://raw.githubusercontent.com/excalidraw/excalidraw/master/packages/excalidraw/fonts/Cascadia/CascadiaCode-Regular.woff2',
    fontFamily: 3,
  },
];

function download(url) {
  return new Promise((resolve, reject) => {
    const follow = (u, depth = 0) => {
      if (depth > 5) return reject(new Error('Too many redirects'));
      const mod = u.startsWith('https') ? https : require('http');
      mod.get(u, { headers: { 'User-Agent': 'excalidraw-generators/1.0' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return follow(res.headers.location, depth + 1);
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode} for ${u}`));
        }
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', reject);
      }).on('error', reject);
    };
    follow(url);
  });
}

async function main() {
  // Lazy require — wawoff2 is a devDependency
  let wawoff2;
  try {
    wawoff2 = require('wawoff2');
  } catch {
    console.error('wawoff2 not found. Run: npm install -D wawoff2');
    process.exit(1);
  }

  fs.mkdirSync(FONTS_DIR, { recursive: true });

  for (const font of FONT_SOURCES) {
    const ttfPath = path.join(FONTS_DIR, `${font.name}.ttf`);

    // Skip if already exists
    if (fs.existsSync(ttfPath)) {
      console.log(`  ✓ ${font.name}.ttf already exists (fontFamily=${font.fontFamily})`);
      continue;
    }

    process.stdout.write(`  ↓ Downloading ${font.name}.woff2 ...`);
    const woff2Buf = await download(font.url);
    console.log(` ${(woff2Buf.length / 1024).toFixed(0)}KB`);

    process.stdout.write(`  ⚙ Converting to TTF ...`);
    const ttfBuf = await wawoff2.decompress(woff2Buf);
    fs.writeFileSync(ttfPath, Buffer.from(ttfBuf));
    console.log(` ${(ttfBuf.byteLength / 1024).toFixed(0)}KB → ${ttfPath}`);
  }

  console.log('\n✅ All fonts ready in fonts/');
}

main().catch(e => { console.error(e); process.exit(1); });
