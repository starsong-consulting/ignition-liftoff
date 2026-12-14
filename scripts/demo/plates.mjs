// Renders the video's intro and outro title plates as PNGs, in the landing page's fonts and colors.
// Usage: node scripts/demo/plates.mjs <outDir>
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const root = new URL('../..', import.meta.url).pathname;
const RC = process.env.RC_REPO ?? join(root, '../Rocket.Chat');
const { chromium } = createRequire(join(RC, 'package.json'))('playwright');
const out = process.argv[2] ?? '/tmp/il-demo';
const font = (file) => `url(data:font/woff2;base64,${readFileSync(join(root, 'site/fonts', file)).toString('base64')})`;
const icon = `data:image/svg+xml;base64,${readFileSync(join(root, 'build/icon-source.svg')).toString('base64')}`;

const page = (body) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: B612; src: ${font('b612-bold.woff2')}; font-weight: 700; }
@font-face { font-family: B612; src: ${font('b612-regular.woff2')}; font-weight: 400; }
@font-face { font-family: "Source Serif 4"; src: ${font('source-serif-4.woff2')}; font-weight: 400 650; }
html, body { margin: 0; width: 1440px; height: 810px; }
body {
  display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: #fff;
  background: radial-gradient(60% 45% at 50% 100%, rgba(255, 122, 46, 0.55), rgba(255, 122, 46, 0) 70%), linear-gradient(#111a46, #241a4c);
}
img { width: 168px; height: 168px; }
h1 { font: 700 104px/1.05 B612; letter-spacing: -0.015em; margin: 28px 0 0; }
p { margin: 0; }
.tagline { font: 400 34px/1.4 "Source Serif 4"; color: #e6eaff; margin-top: 26px; max-width: 900px; }
.works { font: 400 36px/1.4 "Source Serif 4"; color: #e6eaff; margin-top: 26px; }
.url { font: 700 30px/1.4 B612; color: #a9c2ff; margin-top: 18px; }
</style><body>${body}</body>`;

const plates = {
  intro: `<img src="${icon}" alt=""><h1>Ignition Liftoff</h1><p class="tagline">Keep Rocket.Chat rooms and threads side by side.</p>`,
  outro: `<img src="${icon}" alt=""><h1>Ignition Liftoff</h1><p class="works">For macOS, Windows and Linux · Rocket.Chat 8.9+</p><p class="url">starsong-consulting.github.io/ignition-liftoff</p>`,
};

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/home/teal/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome' });
const tab = await browser.newPage({ viewport: { width: 1440, height: 810 } });
for (const [name, body] of Object.entries(plates)) {
  await tab.setContent(page(body));
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: join(out, `${name}.png`) });
}
await browser.close();
console.log(`plates in ${out}`);
