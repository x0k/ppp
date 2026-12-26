import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createLuaHost } from '../dist/index.js';
import { optionsSchema, type LuaOptions } from '../dist/options.js';

function createStreams(input: string[] = []) {
	const encoder = new TextEncoder();
	const decoder = new TextDecoder();
	const chunks = [...input];
	let out = '';
	let err = '';
	const streams = {
		in: {
			read() {
				return encoder.encode(chunks.shift() ?? '');
			}
		},
		out: {
			write(data: Uint8Array) {
				out += decoder.decode(data, { stream: true });
			}
		},
		err: {
			write(data: Uint8Array) {
				err += decoder.decode(data, { stream: true });
			}
		}
	};
	return {
		streams,
		output() {
			return out + decoder.decode();
		},
		errorOutput() {
			return err + decoder.decode();
		}
	};
}

const defaultOptions = v.parse(optionsSchema, {}) satisfies LuaOptions;
const host = createLuaHost({
	glueWasmUrl: new URL('/dist/lua/glue.wasm', globalThis.location.origin).href
});

describe('Lua compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({
			openStandardLibs: true,
			enableProxy: true,
			traceAllocations: false,
			functionTimeout: 0
		});
		expect(
			v.parse(optionsSchema, {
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
		expect(() => v.parse(optionsSchema, { openStandardLibs: 'yes' })).toThrow();
		expect(() => v.parse(optionsSchema, { functionTimeout: -1 })).toThrow();
		expect(() => v.parse(optionsSchema, { functionTimeout: 1.5 })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('Lua runtime host', () => {
	it('compiles and runs the default program', async () => {
		const { streams, output, errorOutput } = createStreams();
		const compiler = await host.compilerFactory(
			{
				signal: new AbortController().signal,
				onCancel: () => ({ [Symbol.dispose]() {} })
			},
			streams,
			defaultOptions
		);
		const program = await compiler.compile(
			{
				signal: new AbortController().signal,
				onCancel: () => ({ [Symbol.dispose]() {} })
			},
			[{ filename: 'main', content: 'print("Hello, World!")' }]
		);
		await program.run({
			signal: new AbortController().signal,
			onCancel: () => ({ [Symbol.dispose]() {} })
		});
		expect(output()).toContain('Hello, World!');
		expect(errorOutput()).toBe('');
	});

	it('applies options and reads stdin through the test compiler', async () => {
		const options = v.parse(optionsSchema, {
			openStandardLibs: true,
			enableProxy: true,
			functionTimeout: 10_000
		});
		const { streams, output } = createStreams(['hello\n', '']);
		const config = host.createTestConfig(streams, options);
		const compiler = await config.luaTestCompilerFactory.create(
			{
				signal: new AbortController().signal,
				onCancel: () => ({ [Symbol.dispose]() {} })
			},
			(input: string) => `output_content = "GOT:" .. tostring(io.read())`,
			(result) => result
		);
		const program = await compiler.compile(
			{
				signal: new AbortController().signal,
				onCancel: () => ({ [Symbol.dispose]() {} })
			},
			[{ filename: 'main', content: 'print("READY")' }]
		);
		expect(
			await program.run(
				{
					signal: new AbortController().signal,
					onCancel: () => ({ [Symbol.dispose]() {} })
				},
				'case'
			)
		).toBe('GOT:hello');
		expect(output()).toContain('READY');
	});
});
