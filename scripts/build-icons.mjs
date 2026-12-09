// Derives every app, installer and tray icon from build/icon-source.svg.
// Needs rsvg-convert (librsvg) on PATH. Run: yarn build-icons
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const icnsConvert = require('@fiahfy/icns-convert');
const icoConvert = require('@fiahfy/ico-convert');
const Jimp = require('jimp');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceSvg = fs.readFileSync(path.join(root, 'build/icon-source.svg'));
const sourceHref = `data:image/svg+xml;base64,${sourceSvg.toString('base64')}`;
// macOS menu-bar images only keep their shape, so they come from a plain silhouette.
const traySvg = fs.readFileSync(path.join(root, 'build/tray-source.svg'));
const trayHref = `data:image/svg+xml;base64,${traySvg.toString('base64')}`;

const PRODUCT_NAME = 'Ignition Liftoff';
const PRESENCE_COLORS = {
  online: '#2DE0A5',
  away: '#FFD21F',
  busy: '#F5455C',
  offline: '#9EA2A8',
};
const BADGE_COLOR = '#F5455C';
const DISCONNECTED_COLOR = '#F38C39';
const UNREAD_BADGES = ['•', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const WINDOWS_ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

const render = (svg, width, height = width) =>
  execFileSync(
    'rsvg-convert',
    ['--width', String(width), '--height', String(height), '--format', 'png'],
    { input: svg, maxBuffer: 64 * 1024 * 1024 }
  );

const write = (relativePath, data) => {
  const file = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
};

// The tray overlays sit in the bottom-right quarter, in the coordinates of the
// badge artwork (viewBox 36 33 23 23, disc centered at 47.5,44.5, radius 11.5).
const inBadgeSpace = (content) =>
  `<g transform="translate(384 384) scale(${204.8 / 23}) translate(-47.5 -44.5)">${content}</g>`;

const AWAY_PATH =
  'M5.13337 9.93325C7.78434 9.93325 9.93338 7.78422 9.93338 5.13325C9.93338 2.48229 7.78434 0.333252 5.13337 0.333252C2.48241 0.333252 0.333374 2.48229 0.333374 5.13325C0.333374 7.78422 2.48241 9.93325 5.13337 9.93325ZM5.80004 2.33325C5.80004 1.96506 5.50156 1.66659 5.13337 1.66659C4.76518 1.66659 4.46671 1.96506 4.46671 2.33325V5.13325V5.45367L4.71691 5.65383L6.71691 7.25383C7.00442 7.48384 7.42395 7.43722 7.65395 7.14972C7.88396 6.86221 7.83735 6.44268 7.54984 6.21267L5.80004 4.81284V2.33325Z';
const BUSY_PATH =
  'M5.13337 9.93325C7.78434 9.93325 9.93338 7.78422 9.93338 5.13325C9.93338 2.48229 7.78434 0.333252 5.13337 0.333252C2.48241 0.333252 0.333374 2.48229 0.333374 5.13325C0.333374 7.78422 2.48241 9.93325 5.13337 9.93325ZM3.53338 4.46655C3.16519 4.46655 2.86671 4.76503 2.86671 5.13322C2.86671 5.50141 3.16519 5.79989 3.53338 5.79989H6.73338C7.10157 5.79989 7.40004 5.50141 7.40004 5.13322C7.40004 4.76503 7.10157 4.46655 6.73338 4.46655H3.53338Z';

const badgeOverlay = (value, background = BADGE_COLOR) => {
  const disc = `<circle cx="47.5" cy="44.5" r="11.5" fill="${background}"/>`;
  if (value === '•') {
    return inBadgeSpace(
      `${disc}<circle cx="47.5" cy="44.5" r="3.5" fill="#FFFFFF"/>`
    );
  }
  if (!value) {
    return inBadgeSpace(disc);
  }
  const label = value > 9 ? '9+' : String(value);
  const fontSize = label.length > 1 ? 11 : 15;
  return inBadgeSpace(
    `${disc}<text x="47.5" y="44.5" dy="0.36em" text-anchor="middle" font-family="DejaVu Sans, Helvetica, Arial, sans-serif" font-weight="bold" font-size="${fontSize}" fill="#FFFFFF">${label}</text>`
  );
};

const presenceOverlay = (presence) => {
  const color = PRESENCE_COLORS[presence];
  if (presence === 'online') {
    return inBadgeSpace(
      `<circle cx="47.5" cy="44.5" r="11.5" fill="${color}"/>`
    );
  }
  if (presence === 'offline') {
    return inBadgeSpace(
      `<circle cx="47.5" cy="44.5" r="9.5" fill="none" stroke="${color}" stroke-width="4"/>`
    );
  }
  return inBadgeSpace(
    `<g transform="translate(35.693 32.693) scale(2.3)"><path fill-rule="evenodd" fill="${color}" d="${presence === 'away' ? AWAY_PATH : BUSY_PATH}"/></g>`
  );
};

const disconnectedOverlay = () =>
  inBadgeSpace(`<mask id="disconnected-cut">
      <circle cx="47.5" cy="44.5" r="11.5" fill="white"/>
      <rect x="45.3" y="38.2" width="4.4" height="9" rx="2.2" fill="black"/>
      <circle cx="47.5" cy="51.0" r="2.3" fill="black"/>
    </mask>
    <circle cx="47.5" cy="44.5" r="11.5" fill="${DISCONNECTED_COLOR}" mask="url(#disconnected-cut)"/>`);

// `monochrome` turns the artwork into a black glyph whose light parts become
// transparent, as macOS template and menu-bar images need.
const trayIcon = ({ overlay, monochrome = false, scale = 1, href = sourceHref }) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <mask id="cut">
      <rect width="512" height="512" fill="white"/>
      <circle cx="384" cy="384" r="128" fill="black"/>
    </mask>
    <filter id="monochrome" color-interpolation-filters="sRGB">
      <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.2126 -0.7152 -0.0722 1 0"/>
    </filter>
  </defs>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <g ${overlay ? 'mask="url(#cut)"' : ''} ${monochrome ? 'filter="url(#monochrome)"' : ''}>
      <image width="512" height="512" href="${href}"/>
    </g>
    ${overlay ?? ''}
  </g>
</svg>`;

const unreadFileName = (badge) =>
  (badge === '•' && 'notification-dot') ||
  (badge > 9 && 'notification-plus-9') ||
  `notification-${badge}`;

const trayVariants = () => [
  ['default', undefined],
  ...Object.keys(PRESENCE_COLORS).map((presence) => [
    `presence-${presence}`,
    presenceOverlay(presence),
  ]),
  ['disconnected', disconnectedOverlay()],
  ...UNREAD_BADGES.map((badge) => [unreadFileName(badge), badgeOverlay(badge)]),
];

const buildAppIcons = async () => {
  const icns = await icnsConvert.convert(
    [1024, 512, 256, 128, 64, 48, 32, 16].map((size) => render(sourceSvg, size))
  );
  write('build/icon.icns', icns);

  const ico = await icoConvert.convert(
    WINDOWS_ICO_SIZES.map((size) => render(sourceSvg, size))
  );
  for (const file of [
    'build/icon.ico',
    'build/installerIcon.ico',
    'build/uninstallerIcon.ico',
    'src/public/images/icon.ico',
  ]) {
    write(file, ico);
  }

  for (const size of [16, 32, 48, 64, 128, 256, 512]) {
    write(`build/icons/${size}x${size}.png`, render(sourceSvg, size));
  }

  write('src/public/images/icon.svg', sourceSvg);
};

const buildAppxAssets = () => {
  write('build/appx/Square150x150Logo.png', render(sourceSvg, 150));
  write('build/appx/Square44x44Logo.png', render(sourceSvg, 44));
  write('build/appx/StoreLogo.png', render(sourceSvg, 512));
  const wide = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 310 150" width="310" height="150">
    <image x="80" y="0" width="150" height="150" href="${sourceHref}"/>
  </svg>`;
  write('build/appx/Wide310x150Logo.png', render(wide, 310, 150));
};

const buildTrayIcons = async () => {
  for (const [name, overlay] of trayVariants()) {
    const svg = trayIcon({ overlay });
    write(`src/public/images/tray/linux/${name}.png`, render(svg, 64));
    write(`src/public/images/tray/linux/${name}@2x.png`, render(svg, 128));
    write(
      `src/public/images/tray/win32/${name}.ico`,
      await icoConvert.convert(
        WINDOWS_ICO_SIZES.map((size) => render(svg, size))
      )
    );
  }

  const darwin = [
    ['defaultTemplate', undefined],
    ['notificationTemplate', badgeOverlay(0, 'black')],
    ...Object.keys(PRESENCE_COLORS).map((presence) => [
      `presence-${presence}`,
      presenceOverlay(presence),
    ]),
    ['disconnected', disconnectedOverlay()],
  ];
  for (const [name, overlay] of darwin) {
    const svg = trayIcon({ overlay, monochrome: true, scale: 0.9, href: trayHref });
    write(`src/public/images/tray/darwin/${name}.png`, render(svg, 24));
    write(`src/public/images/tray/darwin/${name}@2x.png`, render(svg, 48));
  }
};

const wordmark = (x, y, fontSize, anchor = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="DejaVu Sans, Helvetica, Arial, sans-serif" font-weight="bold" font-size="${fontSize}" fill="#1f2329">${PRODUCT_NAME}</text>`;

const buildInstallerArtwork = async () => {
  const dmg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 422" width="600" height="422">
    <rect width="600" height="422" fill="#F7F8FA"/>
    <image x="165" y="44" width="48" height="48" href="${sourceHref}"/>
    ${wordmark(225, 78, 26, 'start')}
  </svg>`;
  write('build/background.png', render(dmg, 600, 422));
  write('build/background@2x.png', render(dmg, 1200, 844));

  const sidebar = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 314" width="164" height="314">
    <rect width="164" height="314" fill="#F7F8FA"/>
    <image x="42" y="80" width="80" height="80" href="${sourceHref}"/>
    ${wordmark(82, 196, 15)}
  </svg>`;
  const bmp = await (
    await Jimp.read(render(sidebar, 164, 314))
  ).getBufferAsync(Jimp.MIME_BMP);
  write('build/installerSidebar.bmp', bmp);
  write('build/uninstallerSidebar.bmp', bmp);
};

await buildAppIcons();
buildAppxAssets();
await buildTrayIcons();
await buildInstallerArtwork();
console.log('Icons written from build/icon-source.svg');
