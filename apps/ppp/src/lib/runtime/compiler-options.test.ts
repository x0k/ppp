import { describe, expect, it } from 'vitest';

import { Language } from '#lib/language.ts';

import {
	createCompilerOptionsStorage,
	defaultCompilerOptions,
	parseCompilerOptions
} from './compiler-options.ts';
import { createCompilerOptionsState } from './compiler-options-state.svelte.ts';

function createMemoryStorage(): Storage {
	const data = new Map<string, string>();
	return {
		get length() {
			return data.size;
		},
		clear() {
			data.clear();
		},
		getItem(key) {
			return data.get(key) ?? null;
		},
		key(index) {
			return [...data.keys()][index] ?? null;
		},
		removeItem(key) {
			data.delete(key);
		},
		setItem(key, value) {
			data.set(key, value);
		}
	};
}

const csharpDefaults = {
	libs: 'minimal',
	optimization: 'debug',
	allowUnsafe: false,
	checkOverflow: false,
	nullable: 'disable',
	warningsAsErrors: false
} as const;

const tsDefaults = {
	target: 'ES2022',
	experimentalDecorators: false,
	emitDecoratorMetadata: false
} as const;

describe('compiler options registry', () => {
	it('returns schema defaults', () => {
		expect(defaultCompilerOptions(Language.CSharp)).toEqual(csharpDefaults);
		expect(defaultCompilerOptions(Language.TypeScript)).toEqual(tsDefaults);
		expect(defaultCompilerOptions(Language.JavaScript)).toEqual({ sourceType: 'module' });
		expect(defaultCompilerOptions(Language.Python)).toEqual({
			optimization: 'none',
			devMode: false
		});
		expect(defaultCompilerOptions(Language.PHP)).toEqual({
			memoryLimit: '256M',
			displayErrors: true,
			reportErrors: true
		});
		expect(defaultCompilerOptions(Language.Go)).toEqual({
			budget: 0,
			maxMemoryMb: 0
		});
		expect(defaultCompilerOptions(Language.Rust)).toEqual({
			ignoreLeaks: true,
			permissiveProvenance: true,
			alignmentCheck: false,
			dataRaceDetector: false,
			stackedBorrows: false,
			validation: false
		});
		expect(defaultCompilerOptions(Language.Gleam)).toEqual({
			warnings: true,
			debugPanics: false
		});
		expect(defaultCompilerOptions(Language.Java)).toEqual({
			enableAssertions: false,
			enableSystemAssertions: false,
			intMode: false
		});
		expect(defaultCompilerOptions(Language.Ruby)).toEqual({
			encoding: 'UTF-8',
			warnings: false
		});
		expect(defaultCompilerOptions(Language.Zig)).toEqual({
			optimization: 'Debug',
			strip: false
		});
		expect(defaultCompilerOptions(Language.Cpp)).toEqual({
			standard: 'c++20',
			optimization: 'O0'
		});
		expect(defaultCompilerOptions(Language.Lua)).toEqual({
			openStandardLibs: true,
			enableProxy: true,
			traceAllocations: false,
			functionTimeout: 0
		});
	});

	it('delegates non-object validation to the schema', () => {
		expect(() => parseCompilerOptions(Language.JavaScript, null)).toThrow(
			'Invalid type: Expected Object'
		);
		expect(() => parseCompilerOptions(Language.CSharp, 'minimal')).toThrow(
			'Invalid type: Expected Object'
		);
		expect(parseCompilerOptions(Language.JavaScript, [])).toEqual(
			defaultCompilerOptions(Language.JavaScript)
		);
		expect(() => parseCompilerOptions(Language.CSharp, [1])).toThrow('Invalid key: Expected never');
	});

	it('rejects unknown options', () => {
		expect(() => parseCompilerOptions(Language.Python, { flag: true })).toThrow();
		expect(() => parseCompilerOptions(Language.PHP, { memoryLimit: '2G' })).toThrow();
		expect(() => parseCompilerOptions(Language.Go, { budget: -1 })).toThrow();
		expect(() => parseCompilerOptions(Language.Rust, { validation: 'yes' })).toThrow();
		expect(() => parseCompilerOptions(Language.Gleam, { warnings: 'yes' })).toThrow();
		expect(() => parseCompilerOptions(Language.Java, { intMode: 'yes' })).toThrow();
		expect(() => parseCompilerOptions(Language.Ruby, { encoding: 'UTF-16' })).toThrow();
		expect(() => parseCompilerOptions(Language.Zig, { optimization: 'Release' })).toThrow();
		expect(() => parseCompilerOptions(Language.Cpp, { standard: 'c++14' })).toThrow();
		expect(() => parseCompilerOptions(Language.Lua, { functionTimeout: -1 })).toThrow();
		expect(() => parseCompilerOptions(Language.CSharp, { libs: 'invalid' })).toThrow();
		expect(() => parseCompilerOptions(Language.CSharp, { nullable: 'strict' })).toThrow();
		expect(() => parseCompilerOptions(Language.TypeScript, { target: 'ES5' })).toThrow();
	});
});

describe('compiler options storage', () => {
	it('loads defaults when no value is stored', () => {
		const storage = createMemoryStorage();
		const options = createCompilerOptionsStorage(storage, 'options', Language.TypeScript);

		expect(options.load()).toEqual(tsDefaults);
	});

	it('falls back to defaults on corrupt or stale values', () => {
		const storage = createMemoryStorage();
		const options = createCompilerOptionsStorage(storage, 'options', Language.CSharp);

		storage.setItem('options', '{');
		expect(options.load()).toEqual(csharpDefaults);

		storage.setItem('options', JSON.stringify({ unknown: true }));
		expect(options.load()).toEqual(csharpDefaults);

		storage.setItem('options', JSON.stringify({ libs: 'invalid' }));
		expect(options.load()).toEqual(csharpDefaults);

		storage.setItem('options', JSON.stringify({ nullable: 'strict' }));
		expect(options.load()).toEqual(csharpDefaults);
	});

	it('saves, loads and clears options', () => {
		const storage = createMemoryStorage();
		const options = createCompilerOptionsStorage(storage, 'options', Language.CSharp);
		const csharpAll = { ...csharpDefaults, libs: 'all' } as const;

		options.save(csharpAll);
		expect(JSON.parse(storage.getItem('options') ?? '')).toEqual(csharpAll);
		expect(options.load()).toEqual(csharpAll);

		options.clear();
		expect(storage.getItem('options')).toBeNull();
		expect(options.load()).toEqual(csharpDefaults);
	});

	it('keeps per-language state independently', () => {
		const storage = createMemoryStorage();
		const csharpAll = { ...csharpDefaults, libs: 'all' } as const;
		const tsDecorators = { ...tsDefaults, experimentalDecorators: true } as const;
		storage.setItem('editor-compiler-options-csharp', JSON.stringify({ libs: 'all' }));
		storage.setItem('editor-compiler-options-typescript', 'invalid');

		const state = createCompilerOptionsState(storage, 'editor-compiler-options');
		expect(state.values[Language.CSharp]).toEqual(csharpAll);
		expect(state.values[Language.TypeScript]).toEqual(tsDefaults);

		state.values[Language.TypeScript] = tsDecorators;
		const snapshot = state.snapshot(Language.TypeScript);
		expect(snapshot).toEqual(tsDecorators);
		snapshot.experimentalDecorators = false;
		snapshot.target = 'ESNext';
		expect(state.values[Language.TypeScript]).toEqual(tsDecorators);
		state.save(Language.TypeScript);

		expect(JSON.parse(storage.getItem('editor-compiler-options-typescript') ?? '')).toEqual(
			tsDecorators
		);
		expect(storage.getItem('editor-compiler-options-csharp')).toBe(JSON.stringify({ libs: 'all' }));
	});
});
