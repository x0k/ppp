import {
	PHP,
	__private__dont__use,
	loadPHPRuntime,
	setPhpIniEntries,
	type EmscriptenOptions
} from '@php-wasm/universal';
import type { Context } from 'libs/context';
import type { Streams } from 'libs/io';

import type { PhpOptions } from './options.js';

// @ts-expect-error hack
import * as phpModule from '/node_modules/@php-wasm/web-8-5/jspi/php_8_5.js';

const PRELOAD_DIR = '/internal/shared/preload';
const STDIN_PRELOAD_PATH = `${PRELOAD_DIR}/stdin.php`;

const STDIN_PRELOAD_SCRIPT = `<?php
foreach ([
	'STDIN' => ['php://stdin', 'r'],
	'STDOUT' => ['php://stdout', 'w'],
	'STDERR' => ['php://stderr', 'w'],
] as $name => [$path, $mode]) {
	if (!defined($name)) {
		$stream = @fopen($path, $mode);
		if ($stream !== false) {
			define($name, $stream);
		}
	}
}
`;

function createPhpIniEntries(options: PhpOptions): Record<string, string> {
	return {
		memory_limit: options.memoryLimit,
		display_errors: options.displayErrors ? '1' : '0',
		error_reporting: options.reportErrors ? 'E_ALL' : '0'
	};
}

function createStdin(read: () => Uint8Array): () => number | null {
	let buffer: Uint8Array = new Uint8Array();
	return () => {
		if (buffer.length === 0) {
			buffer = read();
			if (buffer.length === 0) {
				return null;
			}
		}
		const byte = buffer[0];
		buffer = buffer.subarray(1);
		return byte;
	};
}

function streamOutput(phpRuntime: object, streams: Streams) {
	for (const [event, writer] of [
		['onStdout', streams.out],
		['onStderr', streams.err]
	] as const) {
		let handler: ((chunk: Uint8Array) => void) | undefined;
		Object.defineProperty(phpRuntime, event, {
			configurable: true,
			get: () => handler,
			set: (value: ((chunk: Uint8Array) => void) | undefined) => {
				handler =
					value &&
					((chunk: Uint8Array) => {
						// Forward output immediately. PHP's runStream() only resolves
						// after synchronous stdin reads finish, which would otherwise
						// keep buffered response chunks from reaching the terminal.
						writer.write(chunk);
					});
			}
		});
	}
}

export async function phpCompilerFactory(
	ctx: Context,
	instantiateWasm: EmscriptenOptions['instantiateWasm'],
	streams: Streams,
	options: PhpOptions
) {
	const stdio = createStdin(streams.in.read.bind(streams.in));
	const runtimeId = await loadPHPRuntime(phpModule, {
		instantiateWasm,
		stdin: stdio
	});
	const php = new PHP(runtimeId);
	streamOutput(
		(php as unknown as { [__private__dont__use]: object })[__private__dont__use],
		streams
	);
	await setPhpIniEntries(php, createPhpIniEntries(options));
	php.mkdir(PRELOAD_DIR);
	php.writeFile(STDIN_PRELOAD_PATH, STDIN_PRELOAD_SCRIPT);
	ctx.onCancel(() => {
		php.exit(1);
	});
	return php;
}
