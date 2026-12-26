import { createContext } from 'libs/context';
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
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{ filename: 'main', content: 'print("Hello, World!")' }
		]);
		await program.run(createContext());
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
		const compiler = await config.luaTestCompilerFactory.create<string, string>(createContext(), {
			functionName: 'read_value',
			getArguments: (input) => [input]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main',
				content: `print("READY")

function read_value(input)
  return "GOT:" .. tostring(io.read())
end`
			}
		]);
		await expect(program.run(createContext(), 'case')).resolves.toBe('GOT:hello');
		expect(output()).toContain('READY');
	});

	it('runs payment system cases through the test compiler', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.luaTestCompilerFactory.create<
			{ paymentSystem: string; base: number; amount: number },
			number
		>(createContext(), {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'solution.lua',
				content: `PaymentSystemType = {
  PayPal = 'paypal',
  WebMoney = 'webmoney',
  CatBank = 'cat-bank'
}

function payment(tp, base, amount)
  if tp == PaymentSystemType.PayPal then
    return base + amount
  elseif tp == PaymentSystemType.WebMoney then
    return base + 2 * amount
  elseif tp == PaymentSystemType.CatBank then
    return base * amount
  end
  error("Unknown payment type")
end`
			}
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
	});

	it('converts JSON arguments and results for generic functions', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.luaTestCompilerFactory.create<
			{ text: string; loud: boolean; prefix: string; numbers: number[] },
			string
		>(createContext(), {
			functionName: 'format_value',
			getArguments: ({ text, loud, prefix, numbers }) => [text, loud, prefix, numbers]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'sample.lua',
				content: `function format_value(text, loud, prefix, numbers)
  local value = text
  if loud then
    value = string.upper(value)
  end
  local output = string.sub(prefix, 1, 1) .. value
  for _, number in ipairs(numbers) do
    output = output .. "," .. tostring(number)
  end
  return output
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
	});
});
