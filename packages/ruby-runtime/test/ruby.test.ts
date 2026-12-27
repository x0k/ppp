import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createRubyHost } from '../dist/index.js';
import { optionsSchema, type RubyOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies RubyOptions;
const host = createRubyHost({
	rubyWasmUrl: new URL('/dist/ruby.wasm', globalThis.location.origin).href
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

const solutionCode = `module PaymentSystemType
  PAYPAL = "paypal"
  WEBMONEY = "webmoney"
  CAT_BANK = "cat-bank"
end

def payment(type, base, amount)
  case type
  when PaymentSystemType::PAYPAL
    base + amount
  when PaymentSystemType::WEBMONEY
    base + 2 * amount
  when PaymentSystemType::CAT_BANK
    base * amount
  else
    raise "Unknown payment type"
  end
end
`;

describe('Ruby compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({ encoding: 'UTF-8', warnings: false });
		expect(v.parse(optionsSchema, { encoding: 'ASCII-8BIT', warnings: true })).toEqual({
			encoding: 'ASCII-8BIT',
			warnings: true
		});
		expect(() => v.parse(optionsSchema, { encoding: 'UTF-16' })).toThrow();
		expect(() => v.parse(optionsSchema, { warnings: 'yes' })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('Ruby runtime host', () => {
	it('compiles and runs the default program', async () => {
		const { streams, output, errorOutput } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{ filename: 'main.rb', content: 'puts "Hello, World!"' }
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
		expect(errorOutput()).toBe('');
	}, 60_000);

	it('reads stdin', async () => {
		const { streams, output } = createStreams(['hello\n']);
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.rb',
				content: `$stdout.sync = true
puts "READY"
line = $stdin.gets
puts "GOT:#{line&.strip}"`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('READY');
		expect(output()).toContain('GOT:hello');
	}, 60_000);

	it('runs cases through the test compiler factory', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.rubyTestCompilerFactory.create<
			{ paymentSystem: string; base: number; amount: number },
			number
		>(createContext(), {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		});
		const program = await compiler.compile(createContext(), [
			{ filename: 'solution.rb', content: solutionCode }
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
	}, 90_000);

	it('converts JSON arguments and results for generic functions', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.rubyTestCompilerFactory.create<
			{ text: string; loud: boolean; prefix: string; numbers: number[] },
			string
		>(createContext(), {
			functionName: 'format_value',
			getArguments: ({ text, loud, prefix, numbers }) => [text, loud, prefix, numbers]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'sample.rb',
				content: `def format_value(text, loud, prefix, numbers)
  output = prefix[0] + (loud ? text.upcase : text)
  numbers.each { |number| output += "," + number.to_s }
  output
end`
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
	}, 90_000);
});
