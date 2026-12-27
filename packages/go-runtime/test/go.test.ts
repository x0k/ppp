import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createGoHost } from '../dist/index.js';
import { optionsSchema, type GoOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies GoOptions;
const host = createGoHost({
	compilerWasmUrl: new URL('/dist/compiler.wasm', globalThis.location.origin).href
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

const solutionCode = `package solution

type SystemType int

const (
	PayPal SystemType = iota
	WebMoney
	CatBank
)

func Payment(tp SystemType, base int, amount int) int {
	switch tp {
	case PayPal:
		return base + amount
	case WebMoney:
		return base + 2*amount
	case CatBank:
		return base * amount
	}
	return 0
}
`;

describe('Go compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({ budget: 0, maxMemoryMb: 0 });
		expect(v.parse(optionsSchema, { budget: 1000, maxMemoryMb: 256 })).toEqual({
			budget: 1000,
			maxMemoryMb: 256
		});
		expect(() => v.parse(optionsSchema, { budget: -1 })).toThrow();
		expect(() => v.parse(optionsSchema, { maxMemoryMb: 1.5 })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('Go runtime host', () => {
	it('compiles and runs the default program', async () => {
		const { streams, output, errorOutput } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.go',
				content: `package main

func main() {
	println("Hello, World!")
}
`
			}
		]);
		await program.run(createContext());
		expect(output() + errorOutput()).toContain('Hello, World!');
	}, 120_000);

	it('reads stdin across repeated line-mode runs', async () => {
		const { streams, output } = createStreams(['hello\n', '', 'world\n', '']);
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.go',
				content: `package main

import (
	"bufio"
	"fmt"
	"os"
	"strings"
)

func main() {
	fmt.Println("READY")
	line, err := bufio.NewReader(os.Stdin).ReadString('\\n')
	if err != nil {
		fmt.Println("ERR:" + err.Error())
		return
	}
	fmt.Println("GOT:" + strings.TrimSpace(line))
}
`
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
		const types: Record<string, number> = {
			paypal: 0,
			webmoney: 1,
			'cat-bank': 2
		};
		const compiler = await config.goTestCompilerFactory.create<
			{ paymentSystem: string; base: number; amount: number },
			number
		>(createContext(), {
			functionName: 'solution.Payment',
			getArguments: ({ paymentSystem, base, amount }) => [types[paymentSystem], base, amount]
		});
		const program = await compiler.compile(createContext(), [
			{ filename: 'solution.go', content: solutionCode }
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
		const compiler = await config.goTestCompilerFactory.create<
			{ text: string; loud: boolean; prefix: string; numbers: number[] },
			string
		>(createContext(), {
			functionName: 'solution.FormatValue',
			getArguments: ({ text, loud, prefix, numbers }) => [text, loud, prefix, numbers]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'sample.go',
				content: `package solution

import (
	"strconv"
	"strings"
)

func FormatValue(text string, loud bool, prefix string, numbers []int) string {
	value := text
	if loud {
		value = strings.ToUpper(value)
	}
	output := prefix[:1] + value
	for _, number := range numbers {
		output += "," + strconv.Itoa(number)
	}
	return output
}
`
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
	}, 120_000);
});
