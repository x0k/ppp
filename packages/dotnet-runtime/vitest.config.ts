import { readFile } from 'node:fs/promises';
import { extname, relative, resolve, sep } from 'node:path';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

const crossOriginIsolationHeaders = {
	'Cross-Origin-Embedder-Policy': 'require-corp',
	'Cross-Origin-Opener-Policy': 'same-origin'
};

const contentTypes: Record<string, string> = {
	'.dll': 'application/octet-stream',
	'.js': 'text/javascript',
	'.json': 'application/json',
	'.wasm': 'application/wasm'
};

/**
 * Serves built compiler artifacts verbatim so dotnet.js can resolve its
 * neighboring runtime files and the dll library list without Vite rewriting
 * them. Root-level dist modules (index.js, options.js) still go through Vite.
 */
function serveDistRaw() {
	const dist = resolve(process.cwd(), 'dist');
	return {
		name: 'serve-dist-raw',
		configureServer(server) {
			server.middlewares.use((req, res, next) => {
				const url = new URL(req.url ?? '/', 'http://localhost');
				if (!url.pathname.startsWith('/dist/compiler/') && !url.pathname.startsWith('/dist/lib/')) {
					next();
					return;
				}
				const file = resolve(dist, decodeURIComponent(url.pathname.slice('/dist/'.length)));
				const rel = relative(dist, file);
				if (rel.startsWith('..') || rel === '' || rel.startsWith(sep)) {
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
	};
}

export default defineConfig({
	plugins: [serveDistRaw()],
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
