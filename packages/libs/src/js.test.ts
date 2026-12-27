import { describe, expect, it } from 'vitest';

import { compileJsFiles, compileJsModule, compileJsScript } from './js.js';

describe('compileJsModule', () => {
	it('imports a module from source code', async () => {
		const module = await compileJsModule<{ default: number; answer: number }>(
			'export default 42; export const answer = 42;'
		);
		expect(module.default).toBe(42);
		expect(module.answer).toBe(42);
	});
});

describe('compileJsScript', () => {
	it('runs a classic script and exposes top-level bindings', async () => {
		try {
			const scope = await compileJsScript<Record<string, unknown>>([
				{
					filename: 'main.js',
					content: `var pppScriptTestValue = 21; function pppScriptTestAnswer() { return pppScriptTestValue * 2; }`
				}
			]);
			expect(scope.pppScriptTestValue).toBe(21);
			expect(scope.pppScriptTestAnswer).toBeTypeOf('function');
			expect((scope.pppScriptTestAnswer as () => number)()).toBe(42);
		} finally {
			delete (globalThis as Record<string, unknown>).pppScriptTestValue;
			delete (globalThis as Record<string, unknown>).pppScriptTestAnswer;
		}
	});

	it('throws when no files are provided', async () => {
		await expect(compileJsScript([])).rejects.toThrow('No files to compile');
	});

	it('rejects multiple files', async () => {
		await expect(
			compileJsScript([
				{ filename: 'main.js', content: 'console.log(1);' },
				{ filename: 'other.js', content: 'console.log(2);' }
			])
		).rejects.toThrow('Script mode does not support multiple files; received 2');
	});

	it.each([
		`import value from './value.js';`,
		`import './value.js';`,
		`import('./value.js');`,
		`export function answer() { return 42; }`,
		`console.log(import.meta.url);`
	])('rejects module syntax: %s', async (content) => {
		await expect(compileJsScript([{ filename: 'main.js', content }])).rejects.toThrow(
			'Script mode does not support imports or exports; use module mode instead'
		);
	});
});

describe('compileJsFiles', () => {
	it('compiles and links modules via relative imports', async () => {
		const module = await compileJsFiles<{ default: number }>([
			{
				filename: 'main.js',
				content: `import { value } from './helper.js'; export default value + 1;`
			},
			{
				filename: 'helper.js',
				content: `import { base } from './nested/base'; export const value = base * 2;`
			},
			{
				filename: 'nested/base.mjs',
				content: 'export const base = 20;'
			}
		]);
		expect(module.default).toBe(41);
	});

	it('resolves import specifiers with or without extensions', async () => {
		const module = await compileJsFiles<{ default: number }>([
			{
				filename: 'main.js',
				content: `import { a } from './a'; import { b } from '../b.js'; export default a + b;`
			},
			{ filename: 'a.mjs', content: 'export const a = 1;' },
			{ filename: 'b', content: 'export const b = 2;' }
		]);
		expect(module.default).toBe(3);
	});

	it('uses the explicitly provided entry file', async () => {
		const module = await compileJsFiles<{ default: string }>(
			[
				{ filename: 'main.js', content: `export default 'main';` },
				{ filename: 'other.js', content: `export default 'other';` }
			],
			'other.js'
		);
		expect(module.default).toBe('other');
	});

	it('prefers index or main files as the default entry', async () => {
		const indexModule = await compileJsFiles<{ default: string }>([
			{ filename: 'first.js', content: `export default 'first';` },
			{ filename: 'index.js', content: `export default 'index';` }
		]);
		expect(indexModule.default).toBe('index');

		const mainModule = await compileJsFiles<{ default: string }>([
			{ filename: 'a.js', content: `export default 'a';` },
			{ filename: 'main', content: `export default 'main';` }
		]);
		expect(mainModule.default).toBe('main');

		const firstModule = await compileJsFiles<{ default: string }>([
			{ filename: 'a.js', content: `export default 'a';` },
			{ filename: 'b.js', content: `export default 'b';` }
		]);
		expect(firstModule.default).toBe('a');
	});

	it('shares compiled dependencies between modules', async () => {
		const module = await compileJsFiles<{ default: number }>([
			{
				filename: 'main.js',
				content: `import { a } from './a.js'; import { b } from './b.js'; export default a + b;`
			},
			{ filename: 'a.js', content: `import { base } from './base.js'; export const a = base;` },
			{ filename: 'b.js', content: `import { base } from './base.js'; export const b = base;` },
			{ filename: 'base.js', content: 'export const base = 7;' }
		]);
		expect(module.default).toBe(14);
	});

	it('throws when no files are provided', async () => {
		await expect(compileJsFiles([])).rejects.toThrow('No files to compile');
	});

	it('throws when the entry file is missing', async () => {
		await expect(
			compileJsFiles([{ filename: 'main.js', content: 'export default 1;' }], 'missing.js')
		).rejects.toThrow('Entry file "missing.js" is not among provided files');
	});

	it('detects circular imports', async () => {
		await expect(
			compileJsFiles([
				{ filename: 'a.js', content: `import './b.js'; export default 1;` },
				{ filename: 'b.js', content: `import './a.js'; export default 2;` }
			])
		).rejects.toThrow('Circular import detected: a.js -> b.js -> a.js');
	});
});
