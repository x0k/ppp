import { describe, expect, it, vi } from 'vitest';

import {
	COLOR,
	COLOR_ENCODED,
	createLogger,
	makeErrorWriter,
	redirect,
	type Logger
} from './logger.js';
import type { Writer } from './io.js';

function createCollector() {
	const chunks: Uint8Array[] = [];
	const writer: Writer = {
		write(data) {
			chunks.push(new Uint8Array(data));
		}
	};
	const decoder = new TextDecoder();
	return {
		writer,
		chunks,
		reads() {
			return chunks.map((chunk) => decoder.decode(chunk));
		},
		text() {
			return chunks.map((chunk) => decoder.decode(chunk)).join('');
		}
	};
}

describe('makeErrorWriter', () => {
	it('wraps writes with error color codes', () => {
		const out = createCollector();
		const writer = makeErrorWriter(out.writer);
		const data = new Uint8Array([1, 2, 3]);
		writer.write(data);
		expect(out.chunks).toHaveLength(3);
		expect(out.chunks[0]).toEqual(COLOR_ENCODED.ERROR);
		expect(out.chunks[1]).toEqual(data);
		expect(out.chunks[2]).toEqual(COLOR_ENCODED.RESET);
	});
});

describe('createLogger', () => {
	it('formats log levels with colors', () => {
		const out = createCollector();
		const logger = createLogger(out.writer);

		logger.debug('debug message');
		logger.info('info message');
		logger.warn('warn message');
		logger.error('error message');

		expect(out.reads()).toEqual([
			`[${COLOR.DEBUG}DEBUG${COLOR.RESET}] debug message\n`,
			`[${COLOR.INFO}INFO${COLOR.RESET}] info message\n`,
			`[${COLOR.WARN}WARN${COLOR.RESET}] warn message\n`,
			`[${COLOR.ERROR}ERROR${COLOR.RESET}] error message\n`
		]);
	});
});

describe('redirect', () => {
	function createLoggerMock() {
		return {
			debug: vi.fn(),
			info: vi.fn(),
			warn: vi.fn(),
			error: vi.fn()
		} satisfies Logger;
	}

	it('routes console methods to the logger', () => {
		const logger = createLoggerMock();
		const original = {
			log: vi.fn(),
			debug: vi.fn(),
			trace: vi.fn(),
			info: vi.fn(),
			warn: vi.fn(),
			error: vi.fn(),
			extra: 'value'
		} as unknown as Console;

		const redirected = redirect(original, logger);

		redirected.log('hello', 42);
		redirected.debug('d');
		redirected.trace('t');
		redirected.info('i');
		redirected.warn('w');
		redirected.error('e');

		expect(logger.debug.mock.calls).toEqual([['"hello" 42'], ['"d"'], ['"t"']]);
		expect(logger.info).toHaveBeenCalledWith('"i"');
		expect(logger.warn).toHaveBeenCalledWith('"w"');
		expect(logger.error).toHaveBeenCalledWith('"e"');
		expect((original.log as unknown as ReturnType<typeof vi.fn>).mock.calls).toEqual([]);
		expect((redirected as unknown as { extra: string }).extra).toBe('value');
	});

	it('routes dir to debug with pretty formatting', () => {
		const logger = createLoggerMock();
		const redirected = redirect({} as Console, logger);
		const value = { a: 1 };
		redirected.dir(value);
		expect(logger.debug).toHaveBeenCalledWith('{\n  "a": 1\n}');
	});

	it('routes assert failures to error', () => {
		const logger = createLoggerMock();
		const redirected = redirect({} as Console, logger);

		redirected.assert(true, 'ignored');
		expect(logger.error).not.toHaveBeenCalled();

		redirected.assert(false, 'broken', { code: 1 });
		expect(logger.error).toHaveBeenCalledWith('"broken" {\n  "code": 1\n}');
	});

	it('handles circular values in assert and dir', () => {
		const logger = createLoggerMock();
		const redirected = redirect({} as Console, logger);
		const value: { self?: unknown } = {};
		value.self = value;

		redirected.assert(false, value);
		expect(logger.error).toHaveBeenCalledWith('{\n  "self": "[Circular]"\n}');

		redirected.dir(value);
		expect(logger.debug).toHaveBeenCalledWith('{\n  "self": "[Circular]"\n}');
	});
});
