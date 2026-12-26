import { describe, expect, it } from 'vitest';
import * as v from 'valibot';
import { optionsSchema as cppOptionsSchema } from 'cpp-runtime/options';
import { optionsSchema as dotnetOptionsSchema } from 'dotnet-runtime/options';
import { optionsSchema as gleamOptionsSchema } from 'gleam-runtime/options';
import { optionsSchema as goOptionsSchema } from 'go-runtime/options';
import { optionsSchema as javaOptionsSchema } from 'java-runtime/options';
import { optionsSchema as jsOptionsSchema } from 'javascript-runtime/options';
import { optionsSchema as luaOptionsSchema } from 'lua-runtime/options';
import { optionsSchema as phpOptionsSchema } from 'php-runtime/options';
import { optionsSchema as pythonOptionsSchema } from 'python-runtime/options';
import { optionsSchema as rubyOptionsSchema } from 'ruby-runtime/options';
import { optionsSchema as rustOptionsSchema } from 'rust-runtime/options';
import { optionsSchema as tsOptionsSchema } from 'typescript-runtime/options';
import { optionsSchema as zigOptionsSchema } from 'zig-runtime/options';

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

describe('compiler options schemas', () => {
	it('defaults JavaScript source type to module', () => {
		expect(v.parse(jsOptionsSchema, {})).toEqual({ sourceType: 'module' });
	});

	it('accepts explicit JavaScript source type', () => {
		expect(v.parse(jsOptionsSchema, { sourceType: 'script' })).toEqual({
			sourceType: 'script'
		});
	});

	it('rejects invalid JavaScript options', () => {
		expect(() => v.parse(jsOptionsSchema, { sourceType: 'classic' })).toThrow();
		expect(() => v.parse(jsOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults Python options to no optimization and no development mode', () => {
		expect(v.parse(pythonOptionsSchema, {})).toEqual({
			optimization: 'none',
			devMode: false
		});
	});

	it('accepts explicit Python options', () => {
		expect(v.parse(pythonOptionsSchema, { optimization: 'OO', devMode: true })).toEqual({
			optimization: 'OO',
			devMode: true
		});
	});

	it('rejects invalid Python options', () => {
		expect(() => v.parse(pythonOptionsSchema, { optimization: 'O3' })).toThrow();
		expect(() => v.parse(pythonOptionsSchema, { devMode: 'yes' })).toThrow();
		expect(() => v.parse(pythonOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults PHP options to a 256M memory limit and reporting enabled', () => {
		expect(v.parse(phpOptionsSchema, {})).toEqual({
			memoryLimit: '256M',
			displayErrors: true,
			reportErrors: true
		});
	});

	it('accepts explicit PHP options', () => {
		expect(
			v.parse(phpOptionsSchema, {
				memoryLimit: '512M',
				displayErrors: false,
				reportErrors: false
			})
		).toEqual({
			memoryLimit: '512M',
			displayErrors: false,
			reportErrors: false
		});
	});

	it('rejects invalid PHP options', () => {
		expect(() => v.parse(phpOptionsSchema, { memoryLimit: '2G' })).toThrow();
		expect(() => v.parse(phpOptionsSchema, { displayErrors: 'yes' })).toThrow();
		expect(() => v.parse(phpOptionsSchema, { reportErrors: 'no' })).toThrow();
		expect(() => v.parse(phpOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults Go options to unlimited VM steps and memory', () => {
		expect(v.parse(goOptionsSchema, {})).toEqual({
			budget: 0,
			maxMemoryMb: 0
		});
	});

	it('accepts explicit Go options', () => {
		expect(v.parse(goOptionsSchema, { budget: 100000, maxMemoryMb: 64 })).toEqual({
			budget: 100000,
			maxMemoryMb: 64
		});
	});

	it('rejects invalid Go options', () => {
		expect(() => v.parse(goOptionsSchema, { budget: -1 })).toThrow();
		expect(() => v.parse(goOptionsSchema, { budget: 1.5 })).toThrow();
		expect(() => v.parse(goOptionsSchema, { maxMemoryMb: -1 })).toThrow();
		expect(() => v.parse(goOptionsSchema, { maxMemoryMb: '64' })).toThrow();
		expect(() => v.parse(goOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults Rust options to the existing Miri configuration', () => {
		expect(v.parse(rustOptionsSchema, {})).toEqual({
			ignoreLeaks: true,
			permissiveProvenance: true,
			alignmentCheck: false,
			dataRaceDetector: false,
			stackedBorrows: false,
			validation: false
		});
	});

	it('accepts explicit Rust options', () => {
		expect(
			v.parse(rustOptionsSchema, {
				ignoreLeaks: false,
				permissiveProvenance: false,
				alignmentCheck: true,
				dataRaceDetector: true,
				stackedBorrows: true,
				validation: true
			})
		).toEqual({
			ignoreLeaks: false,
			permissiveProvenance: false,
			alignmentCheck: true,
			dataRaceDetector: true,
			stackedBorrows: true,
			validation: true
		});
	});

	it('rejects invalid Rust options', () => {
		expect(() => v.parse(rustOptionsSchema, { ignoreLeaks: 'yes' })).toThrow();
		expect(() => v.parse(rustOptionsSchema, { validation: 1 })).toThrow();
		expect(() => v.parse(rustOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults Gleam options to warnings enabled and debug panics disabled', () => {
		expect(v.parse(gleamOptionsSchema, {})).toEqual({
			warnings: true,
			debugPanics: false
		});
	});

	it('accepts explicit Gleam options', () => {
		expect(v.parse(gleamOptionsSchema, { warnings: false, debugPanics: true })).toEqual({
			warnings: false,
			debugPanics: true
		});
	});

	it('rejects invalid Gleam options', () => {
		expect(() => v.parse(gleamOptionsSchema, { warnings: 'yes' })).toThrow();
		expect(() => v.parse(gleamOptionsSchema, { debugPanics: 1 })).toThrow();
		expect(() => v.parse(gleamOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults Java options to assertions and interpreted mode disabled', () => {
		expect(v.parse(javaOptionsSchema, {})).toEqual({
			enableAssertions: false,
			enableSystemAssertions: false,
			intMode: false
		});
	});

	it('accepts explicit Java options', () => {
		expect(
			v.parse(javaOptionsSchema, {
				enableAssertions: true,
				enableSystemAssertions: true,
				intMode: true
			})
		).toEqual({
			enableAssertions: true,
			enableSystemAssertions: true,
			intMode: true
		});
	});

	it('rejects invalid Java options', () => {
		expect(() => v.parse(javaOptionsSchema, { enableAssertions: 'yes' })).toThrow();
		expect(() => v.parse(javaOptionsSchema, { intMode: 1 })).toThrow();
		expect(() => v.parse(javaOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults Zig options to debug builds without stripping', () => {
		expect(v.parse(zigOptionsSchema, {})).toEqual({
			optimization: 'Debug',
			strip: false
		});
	});

	it('accepts explicit Zig options', () => {
		expect(v.parse(zigOptionsSchema, { optimization: 'ReleaseFast', strip: true })).toEqual({
			optimization: 'ReleaseFast',
			strip: true
		});
	});

	it('rejects invalid Zig options', () => {
		expect(() => v.parse(zigOptionsSchema, { optimization: 'Release' })).toThrow();
		expect(() => v.parse(zigOptionsSchema, { strip: 'yes' })).toThrow();
		expect(() => v.parse(zigOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults C++ options to C++20 without optimization', () => {
		expect(v.parse(cppOptionsSchema, {})).toEqual({
			standard: 'c++20',
			optimization: 'O0'
		});
	});

	it('accepts explicit C++ options', () => {
		expect(v.parse(cppOptionsSchema, { standard: 'c++23', optimization: 'Oz' })).toEqual({
			standard: 'c++23',
			optimization: 'Oz'
		});
	});

	it('rejects invalid C++ options', () => {
		expect(() => v.parse(cppOptionsSchema, { standard: 'c++14' })).toThrow();
		expect(() => v.parse(cppOptionsSchema, { optimization: 'O4' })).toThrow();
		expect(() => v.parse(cppOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults Lua options to standard libraries, proxies and no limits', () => {
		expect(v.parse(luaOptionsSchema, {})).toEqual({
			openStandardLibs: true,
			enableProxy: true,
			traceAllocations: false,
			functionTimeout: 0
		});
	});

	it('accepts explicit Lua options', () => {
		expect(
			v.parse(luaOptionsSchema, {
				openStandardLibs: false,
				enableProxy: false,
				traceAllocations: true,
				functionTimeout: 500
			})
		).toEqual({
			openStandardLibs: false,
			enableProxy: false,
			traceAllocations: true,
			functionTimeout: 500
		});
	});

	it('rejects invalid Lua options', () => {
		expect(() => v.parse(luaOptionsSchema, { openStandardLibs: 'yes' })).toThrow();
		expect(() => v.parse(luaOptionsSchema, { enableProxy: 1 })).toThrow();
		expect(() => v.parse(luaOptionsSchema, { traceAllocations: 'no' })).toThrow();
		expect(() => v.parse(luaOptionsSchema, { functionTimeout: -1 })).toThrow();
		expect(() => v.parse(luaOptionsSchema, { functionTimeout: 1.5 })).toThrow();
		expect(() => v.parse(luaOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults Ruby options to UTF-8 encoding and warnings disabled', () => {
		expect(v.parse(rubyOptionsSchema, {})).toEqual({
			encoding: 'UTF-8',
			warnings: false
		});
	});

	it('accepts explicit Ruby options', () => {
		expect(v.parse(rubyOptionsSchema, { encoding: 'ASCII-8BIT', warnings: true })).toEqual({
			encoding: 'ASCII-8BIT',
			warnings: true
		});
	});

	it('rejects invalid Ruby options', () => {
		expect(() => v.parse(rubyOptionsSchema, { encoding: 'UTF-16' })).toThrow();
		expect(() => v.parse(rubyOptionsSchema, { warnings: 'yes' })).toThrow();
		expect(() => v.parse(rubyOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults C# options to minimal assemblies and default compiler settings', () => {
		expect(v.parse(dotnetOptionsSchema, {})).toEqual(csharpDefaults);
	});

	it('accepts explicit C# options', () => {
		expect(
			v.parse(dotnetOptionsSchema, {
				libs: 'all',
				optimization: 'release',
				allowUnsafe: true,
				checkOverflow: true,
				nullable: 'annotations',
				warningsAsErrors: true
			})
		).toEqual({
			libs: 'all',
			optimization: 'release',
			allowUnsafe: true,
			checkOverflow: true,
			nullable: 'annotations',
			warningsAsErrors: true
		});
	});

	it('rejects invalid C# options', () => {
		expect(() => v.parse(dotnetOptionsSchema, { libs: 'unknown' })).toThrow();
		expect(() => v.parse(dotnetOptionsSchema, { optimization: 'fast' })).toThrow();
		expect(() => v.parse(dotnetOptionsSchema, { allowUnsafe: 'yes' })).toThrow();
		expect(() => v.parse(dotnetOptionsSchema, { checkOverflow: 1 })).toThrow();
		expect(() => v.parse(dotnetOptionsSchema, { nullable: 'strict' })).toThrow();
		expect(() => v.parse(dotnetOptionsSchema, { warningsAsErrors: 'yes' })).toThrow();
		expect(() => v.parse(dotnetOptionsSchema, { extra: true })).toThrow();
	});

	it('defaults TypeScript options to ES2022 and legacy decorators disabled', () => {
		expect(v.parse(tsOptionsSchema, {})).toEqual(tsDefaults);
	});

	it('accepts explicit TypeScript compiler options', () => {
		expect(
			v.parse(tsOptionsSchema, {
				target: 'ES2020',
				experimentalDecorators: true,
				emitDecoratorMetadata: true
			})
		).toEqual({
			target: 'ES2020',
			experimentalDecorators: true,
			emitDecoratorMetadata: true
		});
	});

	it('rejects invalid TypeScript options', () => {
		expect(() => v.parse(tsOptionsSchema, { target: 'ES5' })).toThrow();
		expect(() => v.parse(tsOptionsSchema, { target: 'es2022' })).toThrow();
		expect(() => v.parse(tsOptionsSchema, { experimentalDecorators: 'yes' })).toThrow();
		expect(() => v.parse(tsOptionsSchema, { emitDecoratorMetadata: 1 })).toThrow();
		expect(() => v.parse(tsOptionsSchema, { extra: true })).toThrow();
	});
});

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
