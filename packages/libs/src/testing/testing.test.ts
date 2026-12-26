import { describe, expect, it, vi } from 'vitest';

import { createContext, withCancel } from '../context.js';
import type { Logger } from '../logger.js';
import { runTests, testCase, type TestProgram } from './testing.js';

function createLogger() {
	return {
		debug: vi.fn(),
		info: vi.fn(),
		warn: vi.fn(),
		error: vi.fn()
	} satisfies Logger;
}

describe('testCase', () => {
	it('derives expected output from the input', () => {
		const double = testCase((input: number) => input * 2);
		expect(double(21)).toEqual({ input: 21, output: 42 });
	});
});

describe('runTests', () => {
	it('runs every test case and returns their count', async () => {
		const ctx = createContext();
		const log = createLogger();
		const run = vi.fn(async (_ctx, input: number) => input + 1);
		const program: TestProgram<number, number> = { run };

		const result = await runTests(ctx, log, program, [
			{ input: 1, output: 2 },
			{ input: 5, output: 6 }
		]);

		expect(result).toBe(2);
		expect(run).toHaveBeenCalledTimes(2);
		expect(run).toHaveBeenNthCalledWith(1, ctx, 1);
		expect(run).toHaveBeenNthCalledWith(2, ctx, 5);
		expect(log.error).not.toHaveBeenCalled();
	});

	it('stops at the first failing test case', async () => {
		const ctx = createContext();
		const log = createLogger();
		const run = vi.fn(async (_ctx, input: number) => input);
		const result = await runTests(ctx, log, { run }, [
			{ input: 1, output: 1 },
			{ input: 2, output: 3 },
			{ input: 3, output: 3 }
		]);

		expect(result).toBe(1);
		expect(run).toHaveBeenCalledTimes(2);
		expect(log.error).toHaveBeenCalledWith('Test case failed, expected "3", but got "2"');
	});

	it('compares nested outputs deeply', async () => {
		const ctx = createContext();
		const log = createLogger();
		const run = vi.fn(async () => ({ a: [1, { b: 2 }] }));

		const result = await runTests(ctx, log, { run }, [
			{ input: null, output: { a: [1, { b: 2 }] } }
		]);

		expect(result).toBe(1);
		expect(log.error).not.toHaveBeenCalled();
	});

	it('reports thrown errors and stops', async () => {
		const ctx = createContext();
		const log = createLogger();
		const run = vi.fn(async () => {
			throw new Error('boom');
		});

		const result = await runTests(ctx, log, { run }, [{ input: 1, output: 1 }]);
		expect(result).toBe(0);
		expect(log.error).toHaveBeenCalledWith('Test case failed: Error: boom');
	});

	it('returns the current index when the context is already canceled', async () => {
		const [ctx, cancel] = withCancel(createContext());
		cancel();
		const log = createLogger();
		const run = vi.fn();

		const result = await runTests(ctx, log, { run }, [{ input: 1, output: 1 }]);
		expect(result).toBe(0);
		expect(run).not.toHaveBeenCalled();
		expect(log.error).toHaveBeenCalledWith('Test canceled by user');
	});

	it('stops when canceled between test cases', async () => {
		const [ctx, cancel] = withCancel(createContext());
		const log = createLogger();
		const run = vi.fn(async (_ctx, input: number) => {
			cancel();
			return input;
		});

		const result = await runTests(ctx, log, { run }, [
			{ input: 1, output: 1 },
			{ input: 2, output: 2 }
		]);

		expect(result).toBe(1);
		expect(run).toHaveBeenCalledTimes(1);
		expect(log.error).toHaveBeenCalledWith('Test canceled by user');
	});
});
