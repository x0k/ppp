import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createZigHost } from '../dist/index.js';
import { optionsSchema, type ZigOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies ZigOptions;
const host = createZigHost({
	zigWasmUrl: new URL('/dist/zig/bin/zig.wasm', globalThis.location.origin).href,
	compilerRtUrl: new URL('/dist/zig/libcompiler_rt.a', globalThis.location.origin).href,
	stdLibUrl: new URL('/dist/zig/zig.tar.gz', globalThis.location.origin).href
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

const solutionCode = `const std = @import("std");

const PaymentSystemType = enum { paypal, webmoney, cat_bank };

fn payment(tp: PaymentSystemType, base: i64, amount: i64) i64 {
    return switch (tp) {
        .paypal => base + amount,
        .webmoney => base + 2 * amount,
        .cat_bank => base * amount,
    };
}
`;

describe('Zig compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({ optimization: 'Debug', strip: false });
		expect(v.parse(optionsSchema, { optimization: 'ReleaseSafe', strip: true })).toEqual({
			optimization: 'ReleaseSafe',
			strip: true
		});
		expect(() => v.parse(optionsSchema, { optimization: 'Fast' })).toThrow();
		expect(() => v.parse(optionsSchema, { strip: 1 })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('Zig runtime host', () => {
	it('compiles and runs the default program', async () => {
		const { streams, output } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.zig',
				content: `const std = @import("std");

pub fn main(init: std.process.Init) !void {
    try std.Io.File.stdout().writeStreamingAll(init.io, "Hello, World!\\n");
}`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('Hello, World!');
	}, 180_000);

	it('compiles with explicit optimization and strip options', async () => {
		const options = v.parse(optionsSchema, { optimization: 'ReleaseSafe', strip: true });
		const { streams, output } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, options);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.zig',
				content: `const std = @import("std");

pub fn main(init: std.process.Init) !void {
    try std.Io.File.stdout().writeStreamingAll(init.io, "OPTIMIZED\\n");
}`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('OPTIMIZED');
	}, 180_000);

	it('reads stdin', async () => {
		const { streams, output } = createStreams(['hello\n']);
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main.zig',
				content: `const std = @import("std");

pub fn main(init: std.process.Init) !void {
    const io = init.io;
    try std.Io.File.stdout().writeStreamingAll(io, "READY\\n");
    var buf: [256]u8 = undefined;
    var reader = std.Io.File.stdin().readerStreaming(io, &buf);
    const line = reader.interface.takeDelimiterExclusive('\\n') catch "";
    try std.Io.File.stdout().writeStreamingAll(io, "GOT:");
    try std.Io.File.stdout().writeStreamingAll(io, line);
    try std.Io.File.stdout().writeStreamingAll(io, "\\n");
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
		const compiler = await config.zigTestCompilerFactory.create<
			{ paymentSystem: 'paypal' | 'webmoney' | 'cat-bank'; base: number; amount: number },
			number
		>(createContext(), {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		});
		const program = await compiler.compile(createContext(), [
			{ filename: 'solution.zig', content: solutionCode }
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
		const compiler = await config.zigTestCompilerFactory.create<
			{ text: string; loud: boolean; numbers: number[] },
			{ total: number; text: string }
		>(createContext(), {
			functionName: 'summarize',
			getArguments: ({ text, loud, numbers }) => [text, loud, numbers]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'solution.zig',
				content: `const Summary = struct {
    total: i64,
    text: []const u8,
};

fn summarize(text: []const u8, loud: bool, numbers: []const i64) Summary {
    var total: i64 = @intCast(text.len);
    if (loud) total += 100;
    for (numbers) |number| {
        total += number;
    }
    return .{ .total = total, .text = text };
}`
			}
		]);
		await expect(
			program.run(createContext(), {
				text: 'a"b\\c\n\t',
				loud: false,
				numbers: [1, 2, 3]
			})
		).resolves.toEqual({ total: 13, text: 'a"b\\c\n\t' });
		await expect(
			program.run(createContext(), {
				text: 'hello',
				loud: true,
				numbers: []
			})
		).resolves.toEqual({ total: 105, text: 'hello' });
	}, 300_000);
});
