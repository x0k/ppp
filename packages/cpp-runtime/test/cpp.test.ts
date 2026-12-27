import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createCppHost } from '../dist/index.js';
import { optionsSchema, type CppOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies CppOptions;
const host = createCppHost({
	clangWasmUrl: new URL('/dist/cpp/clang.wasm', globalThis.location.origin).href,
	lldWasmUrl: new URL('/dist/cpp/lld.wasm', globalThis.location.origin).href,
	sysrootUrl: new URL('/dist/cpp/sysroot.tar', globalThis.location.origin).href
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

const solutionCode = `#include <cstdlib>

enum class SystemType {
  PayPal,
  WebMoney,
  CatBank
};

class Solution {
public:
  static int payment(SystemType type, int base, int amount) {
    switch (type) {
    case SystemType::PayPal:
      return base + amount;
    case SystemType::WebMoney:
      return base + 2 * amount;
    case SystemType::CatBank:
      return base * amount;
    }
    return 0;
  }
};
`;

describe('C++ compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({ standard: 'c++20', optimization: 'O0' });
		expect(v.parse(optionsSchema, { standard: 'c++17', optimization: 'O2' })).toEqual({
			standard: 'c++17',
			optimization: 'O2'
		});
		expect(() => v.parse(optionsSchema, { standard: 'c++14' })).toThrow();
		expect(() => v.parse(optionsSchema, { optimization: 'O4' })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('C++ runtime host', () => {
	it('compiles and runs the default program', async () => {
		const { streams, output, errorOutput } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.cpp',
				content:
					'#include <iostream>\nint main() { std::cout << "Hello, World!" << std::endl; return 0; }'
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
		expect(errorOutput()).toBe('');
	}, 60_000);

	it('applies the standard option and reads stdin', async () => {
		const options = v.parse(optionsSchema, { standard: 'c++17', optimization: 'O1' });
		const { streams, output } = createStreams(['hello\n']);
		const compiler = await host.compilerFactory(createContext(), streams, options);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.cpp',
				content: `#include <iostream>
#include <string>
#include <type_traits>

int main() {
  static_assert(std::is_same_v<std::underlying_type_t<std::byte>, unsigned char>);
  std::cout << "READY" << std::endl;
  std::string line;
  std::getline(std::cin, line);
  std::cout << "GOT:" << line << std::endl;
  return 0;
}`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('READY');
		expect(output()).toContain('GOT:hello');
	}, 60_000);

	it('runs cases through the test compiler factory', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const types = {
			paypal: 0,
			webmoney: 1,
			'cat-bank': 2
		} as const;
		const compiler = await config.cppTestCompilerFactory.create<
			{ paymentSystem: keyof typeof types; base: number; amount: number },
			number
		>(createContext(), {
			functionName: 'Solution::payment',
			getArguments: ({ paymentSystem, base, amount }) => [types[paymentSystem], base, amount]
		});
		const program = await compiler.compile(createContext(), [
			{ filename: 'solution.cpp', content: solutionCode }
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
	}, 120_000);

	it('converts JSON arguments and results for generic functions', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.cppTestCompilerFactory.create<
			{ text: string; loud: boolean; prefix: string; numbers: number[] },
			string
		>(createContext(), {
			functionName: 'format_value',
			getArguments: ({ text, loud, prefix, numbers }) => [text, loud, prefix, numbers]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'sample.cpp',
				content: `#include <cctype>
#include <string>
#include <vector>

std::string format_value(
  const std::string& text,
  bool loud,
  const std::string& prefix,
  const std::vector<int>& numbers
) {
  std::string value = text;
  if (loud) {
    for (char& character : value) {
      character = std::toupper(static_cast<unsigned char>(character));
    }
  }
  std::string output = prefix.substr(0, 1) + value;
  for (int number : numbers) {
    output += "," + std::to_string(number);
  }
  return output;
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
