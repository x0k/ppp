import { expectTypeOf, test } from 'vitest';

import { err, isErr, isOk, ok, unwrap, type Err, type Ok, type Result } from './result.js';

test('isOk and isErr narrow result types', () => {
	const results: Result<number, string>[] = [ok(1), err('nope')];

	const success = results[0]!;
	if (isOk(success)) {
		expectTypeOf(success).toEqualTypeOf<Ok<number>>();
		expectTypeOf(success.value).toEqualTypeOf<number>();
	} else {
		expectTypeOf(success).toEqualTypeOf<Err<string>>();
		expectTypeOf(success.error).toEqualTypeOf<string>();
	}

	const failure = results[1]!;
	if (isErr(failure)) {
		expectTypeOf(failure).toEqualTypeOf<Err<string>>();
		expectTypeOf(failure.error).toEqualTypeOf<string>();
	} else {
		expectTypeOf(failure).toEqualTypeOf<Ok<number>>();
		expectTypeOf(failure.value).toEqualTypeOf<number>();
	}
});

test('unwrap preserves the result type', () => {
	function* generator(): Generator<Result<number, string>, Result<number, string>, number> {
		const a = yield ok(1);
		return ok(a);
	}

	expectTypeOf(unwrap(generator())).toEqualTypeOf<Result<number, string>>();
});
