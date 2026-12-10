// Records the pane demo against the local stack (see README.md) as JPEG frames plus timing, for encode.sh.
// Usage: node scripts/demo/record.mjs [outDir]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const RC = process.env.RC_REPO ?? new URL('../../../Rocket.Chat', import.meta.url).pathname;
const { chromium } = createRequire(join(RC, 'package.json'))('playwright');
const out = process.argv[2] ?? '/tmp/il-demo';
const W = 1440;
const H = 810;
const API = 'http://localhost:3100/api/v1';
const WEB = process.env.WEB ?? 'http://localhost:3200';

const auth = (await (await fetch(`${API}/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: 'panesadmin', password: 'panes-local-test' }) })).json()).data;
const headers = { 'X-User-Id': auth.userId, 'X-Auth-Token': auth.authToken, 'content-type': 'application/json' };
const api = async (method, path, body) => (await fetch(`${API}/${path}`, { method, headers, body: body && JSON.stringify(body) })).json();
const subs = (await api('GET', 'subscriptions.get')).update;
const R = Object.fromEntries(subs.map((s) => [s.name, s.rid]));
const keep = ['launch-control', 'ground-ops', 'telemetry', 'design-review', 'mira'];
for (const s of subs) {
	if (s.t !== 'd') await api('POST', 'subscriptions.read', { rid: s.rid });
	if (!keep.includes(s.name)) await api('POST', 'rooms.hide', { roomId: s.rid });
}
await api('POST', 'users.setPreferences', { data: { themeAppearence: 'light' } });

// A visible cursor, a chip that follows a drag, and a caption bar, drawn into the page so they land in the frames.
const overlay = () => {
	const install = () => {
		if (document.getElementById('demo-cursor')) return;
		const style = document.createElement('style');
		style.textContent = `
			#demo-cursor{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
			#demo-chip{position:fixed;left:0;top:0;z-index:2147483646;pointer-events:none;padding:4px 10px;border-radius:6px;background:#1d74f5;color:#fff;font:600 14px/1.4 system-ui,sans-serif;opacity:0;transform:translate(-200px,-200px);box-shadow:0 4px 12px rgba(0,0,0,.25)}
			.demo-ripple{position:fixed;width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;border:3px solid #ff7a2e;z-index:2147483645;pointer-events:none;animation:demo-ripple .5s ease-out forwards}
			@keyframes demo-ripple{from{transform:scale(.3);opacity:1}to{transform:scale(1.4);opacity:0}}
			#demo-caption{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483644;pointer-events:none;max-width:90vw;padding:12px 22px;border-radius:12px;background:rgba(20,26,66,.92);color:#fff;font:600 22px/1.3 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);opacity:0;transition:opacity .25s;white-space:nowrap}
			#demo-caption.on{opacity:1}`;
		document.head.append(style);
		const cursor = document.createElement('div');
		cursor.id = 'demo-cursor';
		cursor.innerHTML = '<svg viewBox="0 0 26 26" width="26" height="26"><path d="M3 2l18 10.5-8 1.6-3.9 7.4z" fill="#fff" stroke="#141a42" stroke-width="1.6" stroke-linejoin="round"/></svg>';
		const chip = document.createElement('div');
		chip.id = 'demo-chip';
		const caption = document.createElement('div');
		caption.id = 'demo-caption';
		document.documentElement.append(cursor, chip, caption);
		const place = (x, y) => {
			cursor.style.transform = `translate(${x - 3}px,${y - 2}px)`;
			chip.style.transform = `translate(${x + 18}px,${y + 14}px)`;
		};
		addEventListener('mousemove', (e) => place(e.clientX, e.clientY), true);
		addEventListener('dragover', (e) => e.clientX && place(e.clientX, e.clientY), true);
		addEventListener('mousedown', (e) => {
			const ripple = document.createElement('div');
			ripple.className = 'demo-ripple';
			ripple.style.left = `${e.clientX}px`;
			ripple.style.top = `${e.clientY}px`;
			document.documentElement.append(ripple);
			setTimeout(() => ripple.remove(), 600);
		}, true);
		addEventListener('dragstart', (e) => {
			const tabs = e.target.matches?.('[role="tablist"]') ? [...e.target.querySelectorAll('[role="tab"][title], [title]:not(button)')].map((tab) => tab.title) : [];
			const label = tabs.length ? [...new Set(tabs)].join(' + ') : e.target.closest?.('[title]')?.getAttribute('title') || e.target.textContent || '';
			chip.textContent = label.replace(/[^\p{L}\p{N} ._+-]/gu, '').trim().slice(0, 48);
			chip.style.opacity = '1';
		}, true);
		const endDrag = () => { chip.style.opacity = '0'; };
		addEventListener('dragend', endDrag, true);
		addEventListener('drop', endDrag, true);
		window.__caption = (text) => {
			if (text) caption.textContent = text;
			caption.classList.toggle('on', !!text);
		};
	};
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
	else install();
};

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/home/teal/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome' });
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await context.addInitScript(overlay);
const page = await context.newPage();

const ready = async () => {
	await page.locator('[data-pane-group]').first().waitFor({ timeout: 90000 });
	await page.locator('[data-pane-view] header').first().waitFor();
	await page.waitForTimeout(6000);
	await page.getByRole('button', { name: 'Cancel', exact: true }).click({ timeout: 3000 }).catch(() => {});
	await page.waitForTimeout(500);
};
await page.goto(`${WEB}/channel/launch-control`, { timeout: 120000 });
await page.getByRole('textbox', { name: /email|username/i }).fill('panesadmin', { timeout: 120000 });
await page.locator('input[type=password]').fill('panes-local-test');
await page.getByRole('button', { name: 'Login', exact: true }).click();
for (const label of ['Configuration update', 'Confirm configuration update']) await page.getByRole('button', { name: label }).click({ timeout: 6000 }).catch(() => {});
await ready();
const start = { layout: { type: 'group', id: crypto.randomUUID(), views: [R['launch-control']], active: R['launch-control'] }, focused: R['launch-control'] };
await page.evaluate(({ k, v }) => { localStorage.setItem(k, JSON.stringify(v)); localStorage.removeItem('rc-panes:open-mode'); }, { k: `rc-panes:${auth.userId}`, v: start });
await page.goto(`${WEB}/channel/launch-control`);
await ready();

// Pointer moves in small timed steps, so the cursor glides in the frames.
let pos = { x: 160, y: 420 };
const glide = async (x, y, ms = 500) => {
	const from = pos;
	const begin = Date.now();
	for (let t = 0; t < 1; ) {
		t = Math.min(1, (Date.now() - begin) / ms);
		const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
		await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e);
		await page.waitForTimeout(10);
	}
	pos = { x, y };
};
const center = async (locator) => {
	const b = await locator.boundingBox();
	if (!b) throw new Error(`no box for ${locator}`);
	return { x: b.x + b.width / 2, y: b.y + b.height / 2, b };
};
const click = async (locator, pause = 900) => {
	const { x, y } = await center(locator);
	await glide(x, y);
	await page.waitForTimeout(150);
	await page.mouse.down();
	await page.waitForTimeout(60);
	await page.mouse.up();
	await page.waitForTimeout(pause);
};
const drag = async (source, to, pause = 1400, from) => {
	const { x, y } = from ?? (await center(source));
	await glide(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 6, y + 4);
	pos = { x: x + 6, y: y + 4 };
	await glide(to.x, to.y, 1100);
	// Hold still a moment, so the drop preview catches up before the drop.
	for (let i = 0; i < 8; i++) {
		await page.mouse.move(to.x + (i % 2), to.y);
		await page.waitForTimeout(90);
	}
	await page.mouse.up();
	await page.waitForTimeout(pause);
};
const wait = (ms) => page.waitForTimeout(ms);
const chapters = [];
const caption = async (text, chapter) => {
	if (chapter) chapters.push({ at: Date.now() / 1000, title: chapter });
	await page.evaluate((t) => window.__caption(t), text);
};
const sidebar = (href) => page.locator(`a[href="${href}"]`).first();
const group = (tab) => page.locator('[data-pane-group]').filter({ has: page.locator(`[title="${tab}"]`) }).first();
// The whole pane, tab bar and body, of the pane that has a tab with this title.
const paneBox = (tab) =>
	page.evaluate((title) => {
		const bar = [...document.querySelectorAll('[data-pane-group]')].find((g) => g.querySelector(`[title="${title}"]`)).getBoundingClientRect();
		const body = [...document.querySelectorAll('[data-pane-view]')].map((v) => v.getBoundingClientRect()).find((b) => Math.abs(b.left - bar.left) < 2 && Math.abs(b.top - bar.bottom) < 2);
		return { x: bar.left, y: bar.top, width: bar.width, height: body.bottom - bar.top };
	}, tab);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const cdp = await context.newCDPSession(page);
const frames = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
	const file = `f${String(frames.length).padStart(5, '0')}.jpg`;
	writeFileSync(join(out, file), Buffer.from(data, 'base64'));
	frames.push({ file, t: metadata.timestamp, w: metadata.deviceWidth });
	await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await page.mouse.move(pos.x, pos.y);
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
const t0 = Date.now() / 1000;
await wait(800);

await caption('Click a room in the sidebar: it opens as a new tab', 'Open as tabs');
await wait(600);
await click(sidebar('/channel/design-review'), 1100);
await click(sidebar('/channel/telemetry'), 1400);

await caption('Switch the open mode to "In a new pane"', 'Open in new panes');
await click(group('launch-control').getByRole('button', { name: 'Pane options' }), 800);
await click(page.getByRole('menuitem', { name: 'In a new pane' }), 600);
await click(sidebar('/channel/ground-ops'), 1400);

await caption('Open a thread in a pane of its own', 'Threads');
await click(page.locator('[data-pane-group] [title="launch-control"]').first(), 800);
const message = page.locator('[data-pane-view] [role="listitem"]').filter({ hasText: 'Fuel loading starts' }).first();
const m = await center(message);
await glide(m.x, m.y);
await wait(400);
await click(message.getByRole('button', { name: 'More', exact: true }), 600);
await click(page.getByRole('menuitem', { name: 'Open thread in new pane' }), 2200);
await click(page.getByRole('button', { name: /^Close Thread in/ }).first(), 900);

await caption('Drag a room to the side of a pane to split it', 'Drag and drop');
const right = await paneBox('ground-ops');
await drag(page.locator('a[href^="/direct/"]').first(), { x: right.x + right.width / 2, y: right.y + right.height - 90 }, 1300);
await caption('Or drop it on a tab bar to add a tab');
const target = await paneBox('ground-ops');
await drag(page.locator('[data-pane-group] [title="telemetry"]').first(), { x: target.x + target.width * 0.6, y: target.y + 16 }, 1300);

await caption('Drag the empty part of a tab bar to move the whole pane', 'Moving panes');
const bar = await group('ground-ops').getByRole('tablist').boundingBox();
const left = await paneBox('launch-control');
await drag(group('ground-ops').getByRole('tablist'), { x: left.x + 50, y: left.y + left.height / 2 }, 1500, { x: bar.x + bar.width - 40, y: bar.y + bar.height / 2 });

await caption('Columns, Rows and Grid keep each pane\'s tabs together', 'Arranging');
await wait(500);
for (const name of ['Arrange as rows', 'Arrange as grid', 'Arrange as columns']) await click(page.getByRole('button', { name, exact: true }), 1200);
await caption('More layouts: focused pane large, others beside');
await click(page.getByRole('button', { name: 'More layouts', exact: true }), 700);
await click(page.getByRole('menuitem', { name: 'Focused pane large, others beside' }), 1500);
await caption('Tabs gathers every room into one pane');
await click(page.getByRole('button', { name: 'Gather all in one pane', exact: true }), 1300);
await caption('From one pane, Grid gives every room a pane of its own');
await click(page.getByRole('button', { name: 'Arrange as grid', exact: true }), 1700);

await caption('Narrow the window: panes that do not fit fold into tabs', 'Narrow windows');
await page.mouse.move(-10, -10);
// The workspace measures itself, so narrowing the app root stands in for narrowing the window.
const narrow = (w) =>
	page.evaluate((width) => {
		document.documentElement.style.background = '#141a42';
		document.getElementById('demo-cursor').style.opacity = '0';
		document.body.style.background = 'transparent';
		Object.assign(document.getElementById('react-root').style, { width: `${width}px`, overflow: 'hidden', boxShadow: '8px 0 24px rgba(0,0,0,.4)' });
	}, w);
for (let w = W; w >= 900; w -= 20) {
	await narrow(w);
	await wait(25);
}
await wait(1800);
for (let w = 900; w <= W; w += 30) {
	await narrow(w);
	await wait(25);
}
await wait(1400);
await caption('');
await wait(600);

await cdp.send('Page.stopScreencast');
await wait(300);
writeFileSync(join(out, 'frames.json'), JSON.stringify({ width: W, height: H, frames, chapters: chapters.map((c) => ({ ...c, at: c.at - t0 })), t0 }, null, '\t'));
console.log(`${frames.length} frames, ${(Date.now() / 1000 - t0).toFixed(1)}s`);
await api('POST', 'users.setPreferences', { data: { themeAppearence: 'auto' } });
await browser.close();
