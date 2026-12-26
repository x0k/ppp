import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createJsHost } from '../dist/index.js';
import { optionsSchema, type JsOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies JsOptions;

function createStreams(input: Array<string | Uint8Array> = []) {
	const encoder = new TextEncoder();
	const queue = input.map((chunk) => (typeof chunk === 'string' ? encoder.encode(chunk) : chunk));
	const out: Uint8Array[] = [];
	const err: Uint8Array[] = [];
	const decode = (chunks: Uint8Array[]) => {
		const total = chunks.reduce((size, chunk) => size + chunk.length, 0);
		const bytes = new Uint8Array(total);
		let offset = 0;
		for (const chunk of chunks) {
			bytes.set(chunk, offset);
			offset += chunk.length;
		}
		return new TextDecoder().decode(bytes);
	};
	return {
		streams: {
			in: {
				read() {
					return queue.shift() ?? new Uint8Array();
				}
			},
			out: {
				write(data: Uint8Array) {
					out.push(data.slice());
				}
			},
			err: {
				write(data: Uint8Array) {
					err.push(data.slice());
				}
			}
		},
		output() {
			return decode(out);
		},
		errorOutput() {
			return decode(err);
		}
	};
}

const host = createJsHost();

describe('JavaScript compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({ sourceType: 'module' });
		expect(v.parse(optionsSchema, { sourceType: 'script' })).toEqual({ sourceType: 'script' });
		expect(() => v.parse(optionsSchema, { sourceType: 'classic' })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('JavaScript runtime host', () => {
	it('compiles and runs the default module program repeatedly', async () => {
		const { streams, output, errorOutput } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{ filename: 'main', content: 'console.log("Hello, World!");' }
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
		expect(errorOutput()).toBe('');

		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
	});

	it('runs classic scripts when sourceType is script', async () => {
		const options = v.parse(optionsSchema, { sourceType: 'script' });
		const { streams, output } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, options);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.js',
				content: 'console.log(this === globalThis ? "classic-script" : "module-code");'
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('classic-script');
	});

	it('rejects module syntax in script mode', async () => {
		const options = v.parse(optionsSchema, { sourceType: 'script' });
		const { streams } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, options);
		const program = await compiler.compile(createContext(), [
			{ filename: 'main.js', content: 'export const value = 1;' }
		]);
		await expect(program.run(createContext())).rejects.toThrow('Script mode does not support');
	});

	it('runs cases through the test compiler factory', async () => {
		const { streams, output } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = config.jsTestCompilerFactory.create(
			async (
				m: { payment: (type: string, base: number, amount: number) => number },
				input: { type: string; base: number; amount: number }
			) => m.payment(input.type, input.base, input.amount)
		);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'solution.js',
				content: `
export function payment(type, base, amount) {
  if (type === 'paypal') return base + amount;
  if (type === 'webmoney') return base + 2 * amount;
  return base * amount;
}
console.log('READY');
`
			}
		]);
		await expect(
			program.run(createContext(), { type: 'paypal', base: 10, amount: 5 })
		).resolves.toBe(15);
		await expect(
			program.run(createContext(), { type: 'webmoney', base: 10, amount: 5 })
		).resolves.toBe(20);
		await expect(
			program.run(createContext(), { type: 'cat-bank', base: 10, amount: 5 })
		).resolves.toBe(50);
		expect(output()).toContain('READY');
	});

	it('supports script mode in test programs', async () => {
		const options = v.parse(optionsSchema, { sourceType: 'script' });
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, options);
		const compiler = config.jsTestCompilerFactory.create(
			async (global, input: { value: number }) => {
				const fn = (global as { double?: (value: number) => number }).double;
				return fn?.(input.value) ?? -1;
			}
		);
		const program = await compiler.compile(createContext(), [
			{ filename: 'main.js', content: 'function double(value) { return value * 2; }' }
		]);
		await expect(program.run(createContext(), { value: 21 })).resolves.toBe(42);
	});
});
