import { resolve } from 'path';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import { viteStaticCopy } from 'vite-plugin-static-copy';

export default defineConfig({
	build: {
		lib: {
			entry: {
				index: resolve(import.meta.dirname, 'src/index.ts'),
				version: resolve(import.meta.dirname, 'src/version.ts'),
				options: resolve(import.meta.dirname, 'src/options.ts')
			},
			formats: ['es']
		},
		rollupOptions: {
			external: ['valibot', /^libs\//, 'javascript-runtime']
		}
	},
	plugins: [
		dts(),
		viteStaticCopy({
			targets: [
				{
					src: 'node_modules/@typescript/typescript-wasip1-wasm/lib/tsc.wasm',
					dest: '.',
					rename: { stripBase: true }
				}
			]
		})
	]
});
