import { describe, expect, it } from 'vitest';

import { err, ok, unwrap, type Result } from './result.js';

describe('unwrap', () => {
	it('threads successful values through a generator', () => {
		function* generator(): Generator<Result<number, string>, Result<number, string>, number> {
			const a = yield ok(1);
			const b = yield ok(a + 1);
			return ok(b * 2);
		}

		expect(unwrap(generator())).toEqual(ok(4));
	});

	it('stops on the first error', () => {
		const steps: number[] = [];
		function* generator(): Generator<Result<number, string>, Result<number, string>, number> {
			steps.push(1);
			const a = yield ok(1);
			steps.push(2);
			yield err('boom');
			steps.push(3);
			return ok(a);
		}

		expect(unwrap(generator())).toEqual(err('boom'));
		expect(steps).toEqual([1, 2]);
	});
});
