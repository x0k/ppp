import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createTsHost, TsModuleCompiler } from '../dist/index.js';
import { optionsSchema, type TsOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies TsOptions;
const tscWasmUrl = new URL('/dist/tsc.wasm', globalThis.location.origin).href;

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

const host = createTsHost({ tscWasmUrl });

describe('TypeScript compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({
			target: 'ES2022',
			experimentalDecorators: false,
			emitDecoratorMetadata: false
		});
		expect(
			v.parse(optionsSchema, {
				target: 'ES2020',
				experimentalDecorators: true,
				emitDecoratorMetadata: true
			})
		).toEqual({
			target: 'ES2020',
			experimentalDecorators: true,
			emitDecoratorMetadata: true
		});
		expect(() => v.parse(optionsSchema, { target: 'ES5' })).toThrow();
		expect(() => v.parse(optionsSchema, { target: 'es2022' })).toThrow();
		expect(() => v.parse(optionsSchema, { experimentalDecorators: 'yes' })).toThrow();
		expect(() => v.parse(optionsSchema, { emitDecoratorMetadata: 1 })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('TypeScript runtime host', () => {
	it('compiles and runs the default program repeatedly', async () => {
		const { streams, output, errorOutput } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main',
				content: 'const message: string = "Hello, World!"; console.log(message);'
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
		expect(errorOutput()).toBe('');

		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
	});

	it('applies target option when compiling', async () => {
		const module = await WebAssembly.compileStreaming(fetch(tscWasmUrl));
		const compiler = await TsModuleCompiler.create(module);
		const source = 'const value = null ?? "fallback"; console.log(value);';
		const es2015 = compiler.compile(source, { ...defaultOptions, target: 'ES2015' });
		const es2022 = compiler.compile(source, { ...defaultOptions, target: 'ES2022' });
		expect(es2015).not.toContain('??');
		expect(es2022).toContain('??');
	});

	it('applies decorator options and runs decorated classes', async () => {
		const options = v.parse(optionsSchema, {
			experimentalDecorators: true,
			emitDecoratorMetadata: true
		});
		const { streams, output } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, options);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.ts',
				content: `
(Reflect as any).metadata = (key: string) => {
  (globalThis as any).hasMetadata =
    key === 'design:type' || key === 'design:paramtypes' || key === 'design:returntype';
  return () => {};
};

function decorate(_target: unknown, _key: string, descriptor: PropertyDescriptor) {
  const original = descriptor.value;
  descriptor.value = function (this: unknown, ...args: unknown[]) {
    return original.apply(this, args) + ' decorators';
  };
  return descriptor;
}

class Greeter {
  @decorate
  greet() {
    return 'Hello';
  }
}

console.log(new Greeter().greet(), 'metadata=' + Boolean((globalThis as any).hasMetadata));
`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello decorators');
		expect(output()).toContain('metadata=true');
	});

	it('runs cases through the test compiler factory', async () => {
		const { streams, output } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.tsTestCompilerFactory.create(
			createContext(),
			async (
				m: { payment: (type: string, base: number, amount: number) => number },
				input: { type: string; base: number; amount: number }
			) => m.payment(input.type, input.base, input.amount)
		);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'solution.ts',
				content: `
export function payment(type: string, base: number, amount: number): number {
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
			program.run(createContext(), { type: 'cat-bank', base: 10, amount: 5 })
		).resolves.toBe(50);
		expect(output()).toContain('READY');
	});
});
