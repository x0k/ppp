import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createJavaHost } from '../dist/index.js';
import { optionsSchema, type JavaOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies JavaOptions;
const host = createJavaHost({
	libZipUrl: new URL('/dist/doppio/doppio.zip', globalThis.location.origin).href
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

const solutionCode = `enum SystemType {
  PAY_PAL,
  WEB_MONEY,
  CAT_BANK
}

class Solution {
  public static int payment(SystemType type, int base, int amount) {
    switch (type) {
    case PAY_PAL:
      return base + amount;
    case WEB_MONEY:
      return base + 2 * amount;
    case CAT_BANK:
      return base * amount;
    default:
      throw new RuntimeException("Unknown payment type");
    }
  }
}
`;

describe('Java compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({
			enableAssertions: false,
			enableSystemAssertions: false,
			intMode: false
		});
		expect(
			v.parse(optionsSchema, {
				enableAssertions: true,
				enableSystemAssertions: true,
				intMode: true
			})
		).toEqual({
			enableAssertions: true,
			enableSystemAssertions: true,
			intMode: true
		});
		expect(() => v.parse(optionsSchema, { enableAssertions: 1 })).toThrow();
		expect(() => v.parse(optionsSchema, { intMode: 'yes' })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('Java runtime host', () => {
	it('compiles and runs the default program', async () => {
		const { streams, output } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'Program',
				content: `class Program {
  public static void main(String[] args) {
    System.out.println("Hello, World!");
  }
}`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
	}, 180_000);

	it('respects the enableAssertions option', async () => {
		const code = `class Program {
  public static void main(String[] args) {
    boolean enabled = false;
    assert enabled = true;
    System.out.println("assertions=" + enabled);
  }
}`;
		const disabled = createStreams();
		const disabledCompiler = await host.compilerFactory(
			createContext(),
			disabled.streams,
			defaultOptions
		);
		const disabledProgram = await disabledCompiler.compile(createContext(), [
			{ filename: 'Program', content: code }
		]);
		await disabledProgram.run(createContext());
		expect(disabled.output()).toContain('assertions=false');

		const enabled = createStreams();
		const enabledCompiler = await host.compilerFactory(
			createContext(),
			enabled.streams,
			v.parse(optionsSchema, { enableAssertions: true })
		);
		const enabledProgram = await enabledCompiler.compile(createContext(), [
			{ filename: 'Program', content: code }
		]);
		await enabledProgram.run(createContext());
		expect(enabled.output()).toContain('assertions=true');
	}, 180_000);

	it('reads stdin', async () => {
		const { streams, output } = createStreams(['hello\n']);
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'Program',
				content: `import java.io.*;

class Program {
  public static void main(String[] args) throws Exception {
    System.out.println("READY");
    System.out.flush();
    BufferedReader reader = new BufferedReader(new InputStreamReader(System.in));
    String line = reader.readLine();
    System.out.println("GOT:" + line);
  }
}`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('READY');
		expect(output()).toContain('GOT:hello');
	}, 180_000);

	it('runs cases through the test compiler factory', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.javaTestCompilerFactory.create<
			{ paymentSystem: string; base: number; amount: number },
			number
		>(createContext(), {
			className: 'Solution',
			methodName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		});
		const program = await compiler.compile(createContext(), [
			{ filename: 'Solution.java', content: solutionCode }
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
	}, 180_000);

	it('converts JSON arguments and results for generic methods', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.javaTestCompilerFactory.create<
			{ text: string; loud: boolean; prefix: string; numbers: number[] },
			string
		>(createContext(), {
			className: 'Sample',
			methodName: 'format',
			getArguments: ({ text, loud, prefix, numbers }) => [text, loud, prefix, numbers]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'Sample.java',
				content: `class Sample {
  public static String format(String text, boolean loud, String prefix, int[] numbers) {
    StringBuilder builder = new StringBuilder();
    builder.append(prefix.charAt(0));
    builder.append(loud ? text.toUpperCase() : text);
    for (int number : numbers) {
      builder.append(',');
      builder.append(number);
    }
    return builder.toString();
  }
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
	}, 180_000);
});
