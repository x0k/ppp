import { readFile } from 'node:fs/promises';
import { extname, relative, resolve, sep } from 'node:path';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const crossOriginIsolationHeaders = {
	'Cross-Origin-Embedder-Policy': 'require-corp',
	'Cross-Origin-Opener-Policy': 'same-origin'
};

const contentTypes: Record<string, string> = {
	'.a': 'application/octet-stream',
	'.dll': 'application/octet-stream',
	'.gz': 'application/gzip',
	'.js': 'text/javascript',
	'.json': 'application/json',
	'.mjs': 'text/javascript',
	'.rlib': 'application/octet-stream',
	'.so': 'application/octet-stream',
	'.tar': 'application/octet-stream',
	'.wasm': 'application/wasm',
	'.zip': 'application/zip'
};

export default defineConfig({
	plugins: [
		{
			name: 'serve-dist-raw',
			configureServer(server) {
				const dist = resolve(process.cwd(), 'dist');
				server.middlewares.use((req, res, next) => {
					const url = new URL(req.url ?? '/', 'http://localhost');
					if (!url.pathname.startsWith('/dist/')) {
						next();
						return;
					}
					const file = resolve(dist, decodeURIComponent(url.pathname.slice('/dist/'.length)));
					const rel = relative(dist, file);
					if (
						rel.startsWith('..') ||
						rel === '' ||
						rel.startsWith(sep) ||
						(!rel.includes('/') && /\.m?js$/.test(rel))
					) {
						next();
						return;
					}
					readFile(file)
						.then((data) => {
							for (const [name, value] of Object.entries(crossOriginIsolationHeaders)) {
								res.setHeader(name, value);
							}
							res.setHeader(
								'Content-Type',
								contentTypes[extname(file).toLowerCase()] ?? 'application/octet-stream'
							);
							res.end(data);
						})
						.catch(next);
				});
			}
		}
	],
	server: {
		headers: crossOriginIsolationHeaders
	},
	test: {
		expect: { requireAssertions: true },
		browser: {
			enabled: true,
			provider: playwright(),
			instances: [{ browser: 'chromium', headless: true }]
		},
		include: ['test/**/*.test.ts']
	}
});
