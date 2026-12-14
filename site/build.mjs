// Builds the landing page into _site: fills in the latest release's downloads and the demo chapters,
// and copies the icon and the README screenshots. Usage: node site/build.mjs [outDir]
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = dirname(fileURLToPath(import.meta.url));
const root = join(site, '..');
const out = process.argv[2] ?? join(root, '_site');
const repo = 'starsong-consulting/ignition-liftoff';
const pageUrl = 'https://starsong-consulting.github.io/ignition-liftoff/';

const headers = { accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN && { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }) };
const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers });
if (!response.ok) throw new Error(`latest release: ${response.status} ${await response.text()}`);
const release = await response.json();
const version = release.tag_name.replace(/^v/, '');

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const megabytes = (bytes) => `${Math.round(bytes / 1e6)} MB`;
const kinds = { dmg: 'disk image', zip: 'zip', exe: 'installer', AppImage: 'AppImage' };

// Each platform lists its main downloads first; `minor` entries are the alternatives.
const platforms = {
  mac: [
    [/-mac-arm64\.dmg$/, 'Apple silicon'],
    [/-mac-x64\.dmg$/, 'Intel'],
    [/-mac-arm64\.zip$/, 'Apple silicon', 'minor'],
    [/-mac-x64\.zip$/, 'Intel', 'minor'],
  ],
  windows: [
    [/setup-[\d.]+-x64\.exe$/, '64-bit'],
    [/setup-[\d.]+-arm64\.exe$/, 'ARM64'],
    [/setup-[\d.]+-ia32\.exe$/, '32-bit'],
    [/setup-[\d.]+\.exe$/, 'All three in one', 'minor'],
    [/-win-x64\.zip$/, 'Portable, 64-bit', 'minor'],
    [/-win-arm64\.zip$/, 'Portable, ARM64', 'minor'],
    [/-win-ia32\.zip$/, 'Portable, 32-bit', 'minor'],
  ],
  linux: [[/-linux-x86_64\.AppImage$/, '64-bit']],
};

const downloads = Object.fromEntries(
  Object.entries(platforms).map(([platform, entries]) => {
    const items = entries.flatMap(([pattern, label, minor]) => {
      const asset = release.assets.find((a) => pattern.test(a.name));
      if (!asset) return [];
      const kind = kinds[asset.name.split('.').at(-1)];
      return `<li${minor ? ' class="minor"' : ''}><a href="${escape(asset.browser_download_url)}">${escape(label)}</a><span class="meta">${kind}, ${megabytes(asset.size)}</span></li>`;
    });
    if (!items.length) throw new Error(`no ${platform} assets in ${release.tag_name}`);
    return [platform, items.join('')];
  }),
);

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const chapters = JSON.parse(readFileSync(join(site, 'media/chapters.json'), 'utf8'))
  .map(({ at, title }, i) => `<li><button type="button" data-at="${at}"${i === 0 ? ' aria-current="true"' : ''}><span>${escape(title)}</span><time datetime="PT${Math.floor(at)}S">${clock(at)}</time></button></li>`)
  .join('');

// Media URLs carry a content hash, so a new recording is not hidden behind a cached old one.
const hashed = (file) => `${file}?v=${createHash('sha256').update(readFileSync(join(site, file))).digest('hex').slice(0, 10)}`;
const values = { css: hashed('style.css'), js: hashed('main.js'), 'media.video': hashed('media/demo.mp4'), 'media.poster': hashed('media/poster.jpg'), 'media.chapters': hashed('media/chapters.vtt'), version, site: pageUrl, chapters, 'downloads.mac': downloads.mac, 'downloads.windows': downloads.windows, 'downloads.linux': downloads.linux };
const html = readFileSync(join(site, 'index.html'), 'utf8').replace(/\{\{([\w.]+)\}\}/g, (_, key) => {
  if (!(key in values)) throw new Error(`unknown placeholder ${key}`);
  return values[key];
});

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), html);
for (const file of ['style.css', 'main.js', 'fonts', 'media']) cpSync(join(site, file), join(out, file), { recursive: true });
cpSync(join(root, 'build/icon-source.svg'), join(out, 'icon.svg'));
cpSync(join(root, 'docs/images'), join(out, 'images'), { recursive: true });
console.log(`built ${release.tag_name} into ${out}`);
