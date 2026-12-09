// Copies the standalone web client build into build/web-ui, which
// electron-builder ships as resources/web-ui. The UI override serves only
// index.html and bundle/ from it; everything else comes from the server.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.resolve(
  process.env.WEB_UI_DIST ??
    path.join(root, '../Rocket.Chat/apps/meteor/vite/dist')
);
const target = path.join(root, 'build/web-ui');

if (!fs.existsSync(path.join(source, 'index.html'))) {
  console.error(`No web UI build at ${source} (set WEB_UI_DIST)`);
  process.exit(1);
}

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
fs.copyFileSync(
  path.join(source, 'index.html'),
  path.join(target, 'index.html')
);
fs.cpSync(path.join(source, 'bundle'), path.join(target, 'bundle'), {
  recursive: true,
  filter: (file) => !file.endsWith('.map'),
});

console.log(`Copied web UI from ${source} to ${target}`);
