import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createRustHost } from '../dist/index.js';
import { optionsSchema, type RustOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies RustOptions;

const libUrls = import.meta.glob('/dist/lib/*', {
	eager: true,
	query: '?url',
	import: 'default'
}) as Record<string, string>;
const libs = Object.fromEntries(
	Object.entries(libUrls).map(([path, url]): [string, string] => [
		path.slice('/dist/lib/'.length),
		url
	])
);

const host = createRustHost({
	miriWasmUrl: new URL('/dist/miri.wasm', globalThis.location.origin).href,
	libs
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

const solutionCode = `enum PaymentSystemType {
    PayPal,
    WebMoney,
    CatBank,
}

fn payment(tp: PaymentSystemType, base: isize, amount: isize) -> isize {
    match tp {
        PaymentSystemType::PayPal => base + amount,
        PaymentSystemType::WebMoney => base + 2 * amount,
        PaymentSystemType::CatBank => base * amount,
    }
}
`;

describe('Rust compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({
			ignoreLeaks: true,
			permissiveProvenance: true,
			alignmentCheck: false,
			dataRaceDetector: false,
			stackedBorrows: false,
			validation: false
		});
		expect(
			v.parse(optionsSchema, {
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
		expect(() => v.parse(optionsSchema, { ignoreLeaks: 1 })).toThrow();
		expect(() => v.parse(optionsSchema, { validation: 'yes' })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('Rust runtime host', () => {
	it('compiles and runs the default program', async () => {
		const { streams, output } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.rs',
				content: `fn main() {
    println!("Hello, World!");
}`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
	}, 120_000);

	it('respects the ignoreLeaks option', async () => {
		const code = `fn main() {
    let leaked = Box::leak(Box::new(42u8));
    println!("{}", leaked);
}`;
		const ignoring = createStreams();
		const ignoringCompiler = await host.compilerFactory(
			createContext(),
			ignoring.streams,
			defaultOptions
		);
		const ignoringProgram = await ignoringCompiler.compile(createContext(), [
			{ filename: 'main.rs', content: code }
		]);
		await ignoringProgram.run(createContext());
		expect(ignoring.output()).toContain('42');

		const checking = createStreams();
		const checkingCompiler = await host.compilerFactory(
			createContext(),
			checking.streams,
			v.parse(optionsSchema, { ignoreLeaks: false })
		);
		const checkingProgram = await checkingCompiler.compile(createContext(), [
			{ filename: 'main.rs', content: code }
		]);
		await expect(checkingProgram.run(createContext())).rejects.toThrow();
	}, 180_000);

	it('reads stdin', async () => {
		const { streams, output } = createStreams(['hello\n']);
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.rs',
				content: `use std::io::{self, Write};

fn main() {
    print!("READY\\n");
    io::stdout().flush().unwrap();
    let mut line = String::new();
    io::stdin().read_line(&mut line).unwrap();
    println!("GOT:{}", line.trim());
}`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('READY');
		expect(output()).toContain('GOT:hello');
	}, 120_000);

	it('runs cases through the test compiler factory', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.rustTestCompilerFactory.create<
			{ paymentSystem: 'paypal' | 'webmoney' | 'cat-bank'; base: number; amount: number },
			number
		>(createContext(), {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		});
		const program = await compiler.compile(createContext(), [
			{ filename: 'solution.rs', content: solutionCode }
		]);
		await expect(
			program.run(createContext(), { paymentSystem: 'paypal', base: 10, amount: 5 })
		).resolves.toBe(15);
		await expect(
			program.run(createContext(), { paymentSystem: 'webmoney', base: 10, amount: 5 })
		).resolves.toBe(20);
		await expect(
			program.run(createContext(), { paymentSystem: 'cat-bank', base: 10, amount: 5 })
		).resolves.toBe(50);
	}, 240_000);

	it('converts JSON arguments and results for generic functions', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.rustTestCompilerFactory.create<
			{ text: string; loud: boolean; prefix: string; numbers: number[] },
			string
		>(createContext(), {
			functionName: 'format_value',
			getArguments: ({ text, loud, prefix, numbers }) => [text, loud, prefix, numbers]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'solution.rs',
				content: `fn format_value(
    text: String,
    loud: bool,
    prefix: String,
    numbers: Vec<i64>,
) -> String {
    let value = if loud { text.to_uppercase() } else { text };
    let mut output = prefix.chars().next().map(|c| c.to_string()).unwrap_or_default();
    output.push_str(&value);
    for number in numbers {
        output.push_str(&format!(",{}", number));
    }
    output
}`
			}
		]);
		await expect(
			program.run(createContext(), {
				text: 'a"b\\c\n\t',
				loud: false,
				prefix: '>',
				numbers: [1, 2, 3]
			})
		).resolves.toBe('>a"b\\c\n\t,1,2,3');
		await expect(
			program.run(createContext(), {
				text: 'hello',
				loud: true,
				prefix: '!',
				numbers: []
			})
		).resolves.toBe('!HELLO');
	}, 300_000);
});
