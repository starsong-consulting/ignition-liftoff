// Serves a built web client (index.html and bundle/) and proxies everything else to a Rocket.Chat server,
// like the desktop app's UI override does. Usage: node serve-web-ui.mjs <web-ui dir> [port] [server]
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import { extname, join, normalize } from 'node:path';

const [dir, port = '3200', server = 'http://localhost:3100'] = process.argv.slice(2);
const upstream = new URL(server);
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.wasm': 'application/wasm' };

const serveFile = (res, file) => {
	res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
	createReadStream(file).pipe(res);
};

createServer((req, res) => {
	const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
	if (path.startsWith('/bundle/')) {
		const file = join(dir, normalize(path));
		if (file.startsWith(dir) && existsSync(file) && statSync(file).isFile()) return serveFile(res, file);
	}
	const isPage = req.method === 'GET' && (req.headers.accept ?? '').includes('text/html') && !path.startsWith('/api/');
	if (isPage) return serveFile(res, join(dir, 'index.html'));
	const proxied = request({ host: upstream.hostname, port: upstream.port, method: req.method, path: req.url, headers: { ...req.headers, host: upstream.host } }, (up) => {
		res.writeHead(up.statusCode, up.headers);
		up.pipe(res);
	});
	proxied.on('error', () => res.destroy());
	req.pipe(proxied);
})
	.on('upgrade', (req, socket, head) => {
		const up = connect(Number(upstream.port), upstream.hostname, () => {
			const headers = Object.entries({ ...req.headers, host: upstream.host }).map(([k, v]) => `${k}: ${v}`).join('\r\n');
			up.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers}\r\n\r\n`);
			up.write(head);
			up.pipe(socket).pipe(up);
		});
		up.on('error', () => socket.destroy());
		socket.on('error', () => up.destroy());
	})
	.listen(Number(port), '127.0.0.1', () => console.log(`http://localhost:${port}`));
