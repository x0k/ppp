import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createGleamHost } from '../dist/index.js';
import { optionsSchema, type GleamOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies GleamOptions;
const host = createGleamHost({
	compilerWasmUrl: new URL('/dist/gleam_wasm_bg.wasm', globalThis.location.origin).href,
	stdlibIndexUrl: new URL('/dist/precompiled', globalThis.location.origin).href
});

function createStreams(input: string[] = []) {
	const encoder = new TextEncoder();
	const bytes = input.map((chunk) => encoder.encode(chunk));
	const out: Uint8Array[] = [];
	const err: Uint8Array[] = [];
	const decode = (chunks: Uint8Array[]) => {
		const total = chunks.reduce((size, chunk) => size + chunk.length, 0);
		const data = new Uint8Array(total);
		let offset = 0;
		for (const chunk of chunks) {
			data.set(chunk, offset);
			offset += chunk.length;
		}
		return new TextDecoder().decode(data);
	};
	return {
		streams: {
			in: {
				read() {
					return bytes.shift() ?? new Uint8Array();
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

const solutionCode = `pub type PaymentSystemType {
  PayPal
  WebMoney
  CatBank
}

pub fn payment(tp: PaymentSystemType, base: Int, amount: Int) -> Int {
  case tp {
    PayPal -> base + amount
    WebMoney -> base + 2 * amount
    CatBank -> base * amount
  }
}
`;

describe('Gleam compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({ warnings: true, debugPanics: false });
		expect(v.parse(optionsSchema, { warnings: false, debugPanics: true })).toEqual({
			warnings: false,
			debugPanics: true
		});
		expect(() => v.parse(optionsSchema, { warnings: 'yes' })).toThrow();
		expect(() => v.parse(optionsSchema, { debugPanics: 1 })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('Gleam runtime host', () => {
	it('compiles and runs the default program', async () => {
		const { streams, output } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.gleam',
				content: `import gleam/io

pub fn main() {
  io.println("Hello, World!")
}`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
	}, 120_000);

	it('respects the warnings option', async () => {
		const code = `import gleam/io
import gleam/string

pub fn main() {
  io.println("Hello, World!")
}`;
		const withWarnings = createStreams();
		const compiler = await host.compilerFactory(
			createContext(),
			withWarnings.streams,
			defaultOptions
		);
		await compiler.compile(createContext(), [{ filename: 'main.gleam', content: code }]);
		expect(withWarnings.output()).toContain('warning:');

		const withoutWarnings = createStreams();
		const quietCompiler = await host.compilerFactory(
			createContext(),
			withoutWarnings.streams,
			v.parse(optionsSchema, { warnings: false })
		);
		await quietCompiler.compile(createContext(), [{ filename: 'main.gleam', content: code }]);
		expect(withoutWarnings.output()).not.toContain('warning:');
	}, 120_000);

	it('reads stdin across repeated line-mode runs', async () => {
		const { streams, output } = createStreams(['hello\n', '', 'world\n', '']);
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.gleam',
				content: `import gleam/io
import gleam/string

pub fn main() {
  io.println("READY")
  case io.read_line() {
    Ok(line) -> io.println("GOT:" <> string.trim(line))
    Error(_) -> io.println("ERR")
  }
}`
			}
		]);
		await program.run(createContext());
		await program.run(createContext());
		expect(output()).toContain('READY');
		expect(output()).toContain('GOT:hello');
		expect(output()).toContain('GOT:world');
	}, 120_000);

	it('runs cases through the test compiler factory', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.gleamTestCompilerFactory.create(
			createContext(),
			async (
				m: {
					PayPal: new () => unknown;
					WebMoney: new () => unknown;
					CatBank: new () => unknown;
					payment(type: unknown, base: number, amount: number): number;
				},
				input: { paymentSystem: string; base: number; amount: number }
			) => {
				const systems: Record<string, unknown> = {
					paypal: new m.PayPal(),
					webmoney: new m.WebMoney(),
					'cat-bank': new m.CatBank()
				};
				return m.payment(systems[input.paymentSystem], input.base, input.amount);
			}
		);
		const program = await compiler.compile(createContext(), [
			{ filename: 'solution.gleam', content: solutionCode }
		]);
		await expect(
			program.run(createContext(), { paymentSystem: 'paypal', base: 10, amount: 5 })
		).resolves.toBe(15);
		await expect(
			program.run(createContext(), { paymentSystem: 'cat-bank', base: 10, amount: 5 })
		).resolves.toBe(50);
	}, 120_000);
});
