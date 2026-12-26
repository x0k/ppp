import { createContext } from 'libs/context';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { createPhpHost } from '../dist/index.js';
import { optionsSchema, type PhpOptions } from '../dist/options.js';

const defaultOptions = v.parse(optionsSchema, {}) satisfies PhpOptions;
const phpWasmUrl = new URL('/dist/php.wasm', globalThis.location.origin).href;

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

const host = createPhpHost({ phpWasmUrl });

describe('PHP compiler options', () => {
	it('uses defaults and rejects invalid values', () => {
		expect(defaultOptions).toEqual({
			memoryLimit: '256M',
			displayErrors: true,
			reportErrors: true
		});
		expect(
			v.parse(optionsSchema, {
				memoryLimit: '512M',
				displayErrors: false,
				reportErrors: false
			})
		).toEqual({
			memoryLimit: '512M',
			displayErrors: false,
			reportErrors: false
		});
		expect(() => v.parse(optionsSchema, { memoryLimit: '2G' })).toThrow();
		expect(() => v.parse(optionsSchema, { displayErrors: 'yes' })).toThrow();
		expect(() => v.parse(optionsSchema, { reportErrors: 'no' })).toThrow();
		expect(() => v.parse(optionsSchema, { extra: true })).toThrow();
	});
});

describe('PHP runtime host', () => {
	it('supports the default program and applies options', async () => {
		const { streams, output, errorOutput } = createStreams();
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		await (
			await compiler.compile(createContext(), [
				{ filename: 'main', content: '<?php echo "Hello, World!\\n";' }
			])
		).run(createContext());
		expect(output()).toContain('Hello, World!');
		expect(errorOutput()).toBe('');

		const options = v.parse(optionsSchema, {
			memoryLimit: '512M',
			displayErrors: false,
			reportErrors: false
		});
		const configured = createStreams();
		const configuredCompiler = await host.compilerFactory(
			createContext(),
			configured.streams,
			options
		);
		await (
			await configuredCompiler.compile(createContext(), [
				{
					filename: 'main',
					content: `<?php
echo ini_get('memory_limit') . ' display=' . (ini_get('display_errors') ? 'on' : 'off') . ' report=' . (error_reporting() === 0 ? 'off' : 'on') . PHP_EOL;`
				}
			])
		).run(createContext());
		expect(configured.output()).toContain('512M display=off report=off');
	});

	it('reads stdin from the editor input stream', async () => {
		const { streams, output } = createStreams(['hello\n', '']);
		const compiler = await host.compilerFactory(createContext(), streams, defaultOptions);
		const program = await compiler.compile(createContext(), [
			{
				filename: 'main',
				content: `<?php
echo "READY\\n";
flush();
$line = fgets(STDIN);
echo "GOT:" . trim($line) . "\\n";
`
			}
		]);
		await program.run(createContext());
		expect(output()).toContain('READY');
		expect(output()).toContain('GOT:hello');
	});

	it('runs cases through the test compiler factory', async () => {
		const { streams, output } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.phpTestCompilerFactory.create<
			{ paymentSystem: string; base: number; amount: number },
			number
		>(createContext(), {
			functionName: 'payment',
			getArguments: ({ paymentSystem, base, amount }) => [paymentSystem, base, amount]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'solution.php',
				content: `<?php
enum PaymentSystemType: string {
    case PAYPAL = 'paypal';
    case WEBMONEY = 'webmoney';
    case CAT_BANK = 'cat-bank';
}

function payment(PaymentSystemType $type, int $base, int $amount): int {
    return match ($type) {
        PaymentSystemType::PAYPAL => $base + $amount,
        PaymentSystemType::WEBMONEY => $base + 2 * $amount,
        PaymentSystemType::CAT_BANK => $base * $amount,
    };
}
echo "READY\\n";
`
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
		expect(output()).toContain('READY');
	});

	it('converts JSON arguments and results for generic functions', async () => {
		const { streams } = createStreams();
		const config = host.createTestConfig(streams, defaultOptions);
		const compiler = await config.phpTestCompilerFactory.create<
			{ text: string; loud: boolean; prefix: string; numbers: number[] },
			string
		>(createContext(), {
			functionName: 'format_value',
			getArguments: ({ text, loud, prefix, numbers }) => [text, loud, prefix, numbers]
		});
		const program = await compiler.compile(createContext(), [
			{
				filename: 'sample.php',
				content: `<?php
function format_value(string $text, bool $loud, string $prefix, array $numbers): string {
    $output = $prefix[0] . ($loud ? strtoupper($text) : $text);
    foreach ($numbers as $number) {
        $output .= ',' . $number;
    }
    return $output;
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
	});
});
