import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createPythonHost } from '../dist/index.js';
import { optionsSchema, type PythonOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies PythonOptions;
const host = createPythonHost({
	indexUrl: new URL('/dist/pyodide/', globalThis.location.origin).href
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

const solutionCode = `from enum import Enum

class PaymentSystemType(Enum):
  PAYPAL = "paypal"
  WEBMONEY = "webmoney"
  CAT_BANK = "cat-bank"

def payment(
  type: PaymentSystemType,
  base: int,
  amount: int
) -> int:
  if type == PaymentSystemType.PAYPAL:
    return base + amount
  elif type == PaymentSystemType.WEBMONEY:
    return base + 2 * amount
  elif type == PaymentSystemType.CAT_BANK:
    return base * amount
  raise ValueError("Unknown payment type")
`;

describe('Python compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({ optimization: 'none', devMode: false });
		expect(v.parse(optionsSchema, { optimization: 'OO', devMode: true })).toEqual({
			optimization: 'OO',
			devMode: true
		});
		expect(() => v.parse(optionsSchema, { optimization: '-O' })).toThrow();
		expect(() => v.parse(optionsSchema, { devMode: 1 })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('Python runtime host', () => {
	it('compiles and runs the default program', async () => {
		const { streams, output, errorOutput } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{ filename: 'main.py', content: 'print("Hello, World!")' }
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
		expect(errorOutput()).toBe('');
	}, 120_000);

	it('reads stdin', async () => {
		const { streams, output } = createStreams(['hello\n']);
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.py',
				content: `print("READY", flush=True)
line = input()
print("GOT:" + line)`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('READY');
		expect(output()).toContain('GOT:hello');
	}, 120_000);

	it('runs cases through the test compiler factory', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.pythonTestCompilerFactory.create<
			{ paymentSystem: string; base: number; amount: number },
			number
		>(createContext(), {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		});
		const program = await compiler.compile(createContext(), [
			{ filename: 'solution.py', content: solutionCode }
		]);
		expect(
			await program.run(createContext(), {
				paymentSystem: 'paypal',
				base: 10,
				amount: 5
			})
		).toBe(15);
		expect(
			await program.run(createContext(), {
				paymentSystem: 'webmoney',
				base: 10,
				amount: 5
			})
		).toBe(20);
		expect(
			await program.run(createContext(), {
				paymentSystem: 'cat-bank',
				base: 10,
				amount: 5
			})
		).toBe(50);
	}, 120_000);

	it('converts JSON arguments and results for generic functions', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.pythonTestCompilerFactory.create<
			{ text: string; loud: boolean; prefix: string; numbers: number[] },
			string
		>(createContext(), {
			functionName: 'format_value',
			getArguments: ({ text, loud, prefix, numbers }) => [text, loud, prefix, numbers]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'sample.py',
				content: `def format_value(text: str, loud: bool, prefix: str, numbers: list[int]) -> str:
    output = prefix[0] + (text.upper() if loud else text)
    for number in numbers:
        output += ',' + str(number)
    return output`
			}
		]);
		expect(
			await program.run(createContext(), {
				text: 'a"b\\c\n\t',
				loud: false,
				prefix: '>',
				numbers: [1, 2, 3]
			})
		).toBe('>a"b\\c\n\t,1,2,3');
		expect(
			await program.run(createContext(), {
				text: 'hello',
				loud: true,
				prefix: '!',
				numbers: []
			})
		).toBe('!HELLO');
	}, 120_000);
});
