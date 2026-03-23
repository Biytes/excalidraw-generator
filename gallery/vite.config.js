import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import fs from 'fs';
import path from 'path';

const PNG_DIR = path.resolve(__dirname, '../output/png');

function scanPngs() {
  if (!fs.existsSync(PNG_DIR)) return { files: [], groups: {} };
  const files = fs.readdirSync(PNG_DIR)
    .filter(f => f.endsWith('.png'))
    .map(f => f.replace('.png', ''))
    .sort();
  const groups = {};
  files.forEach(name => {
    const prefix = name.match(/^([a-z]+)/)?.[1] || 'other';
    if (!groups[prefix]) groups[prefix] = [];
    groups[prefix].push(name);
  });
  return { files, groups };
}

function pngGalleryPlugin() {
  return {
    name: 'png-gallery',
    configureServer(server) {
      server.middlewares.use('/api/files', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(scanPngs()));
      });
      server.middlewares.use('/png', (req, res, next) => {
        const filePath = path.join(PNG_DIR, decodeURIComponent(req.url));
        if (fs.existsSync(filePath) && filePath.endsWith('.png')) {
          res.setHeader('Content-Type', 'image/png');
          res.setHeader('Cache-Control', 'no-cache');
          fs.createReadStream(filePath).pipe(res);
        } else {
          next();
        }
      });
    },
    transformIndexHtml() {
      return [{
        tag: 'script',
        attrs: { id: 'png-data', type: 'application/json' },
        children: JSON.stringify(scanPngs()),
        injectTo: 'head',
      }];
    },
  };
}

export default defineConfig({
  plugins: [vue(), pngGalleryPlugin()],
  build: {
    outDir: '../output',
    emptyOutDir: false,
  },
});
