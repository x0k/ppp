import esbuild from 'esbuild';
import fs from 'fs/promises';
import { exec } from 'child_process';

await fs.rm('dist', { recursive: true, force: true });
await fs.rm('tsconfig.tsbuildinfo', { force: true });

// BrowserFS's standalone bundle is built with webpack's `(function() { return
// this; })()` global shim. In an ES module `this` is undefined, which breaks
// its internal `Buffer.from` and storage feature checks. Point the shim at
// `globalThis` instead of carrying a package patch for this single check.
const browserfsGlobalShim = {
	name: 'browserfs-global-shim',
	setup(build) {
		build.onLoad({ filter: /browserfs[\\/]dist[\\/]browserfs\.js$/ }, async (args) => {
			const source = await fs.readFile(args.path, 'utf8');
			const legacyThis = '(function() { return this; }())';
			if (!source.includes(legacyThis)) {
				throw new Error(`BrowserFS global shim not found in ${args.path}`);
			}
			return {
				contents: source.replaceAll(legacyThis, 'globalThis'),
				loader: 'js'
			};
		});
	}
};

console.log('Build main bundle...');
await esbuild
	.build({
		outdir: 'dist',
		entryPoints: ['src/index.ts'],
		bundle: true,
		sourcemap: 'external',
		inject: ['src/bfs-shim.js'],
		format: 'esm',
		target: 'es2022',
		define: {
			global: 'globalThis',
			setImmediate: 'queueMicrotask'
		},
		// doppiojvm's bundled crypto-browserify rng.js assigns to `_crypto`
		// without a declaration, which throws in strict-mode ES modules.
		banner: {
			js: 'var _crypto;'
		},
		alias: {
			buffer: 'browserfs/dist/shims/buffer',
			fs: 'browserfs/dist/shims/fs',
			path: 'browserfs/dist/shims/path',
			processGlobal: 'browserfs/dist/shims/process.js',
			bufferGlobal: 'browserfs/dist/shims/bufferGlobal.js',
			bfsGlobal: 'browserfs'
		},
		plugins: [browserfsGlobalShim],
		external: ['libs/*', 'valibot']
	})
	.catch(() => process.exit(1));

console.log('Build options bundle...');
await esbuild.build({
	outdir: 'dist',
	entryPoints: ['src/options.ts'],
	bundle: true,
	sourcemap: 'external',
	format: 'esm',
	target: 'es2022',
	external: ['libs/*', 'valibot']
});

console.log('Build version bundle...');
await esbuild.build({
	outdir: 'dist',
	entryPoints: ['src/version.ts'],
	bundle: true,
	sourcemap: 'external',
	format: 'esm',
	target: 'es2022'
});

console.log('Generate typescript definitions...');
await new Promise((resolve, reject) => {
	exec('npx tsc', (error) => {
		if (error) {
			reject(error);
			return;
		}
		resolve();
	});
});

console.log('Copy doppio.zip...');
await fs.cp('src/vendor/doppio.zip', 'dist/doppio/doppio.zip', { force: true });
