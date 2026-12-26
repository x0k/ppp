import { describe, expect, it } from 'vitest';

import { stringifyError } from './error.js';

describe('stringifyError', () => {
	it('returns string and Error messages', () => {
		expect(stringifyError('oops')).toBe('oops');
		expect(stringifyError(new TypeError('bad type'))).toBe('bad type');
	});

	it('uses custom toString implementations', () => {
		expect(stringifyError({ toString: () => 'custom error' })).toBe('custom error');
		class CustomError {
			toString() {
				return 'class error';
			}
		}
		expect(stringifyError(new CustomError())).toBe('class error');
	});

	it('serializes plain objects and other primitives', () => {
		expect(stringifyError({ code: 404, message: 'not found' })).toBe(
			'{"code":404,"message":"not found"}'
		);
		expect(stringifyError({ toString: () => '[object Object]', value: 1 })).toBe('{"value":1}');
		expect(stringifyError(undefined)).toBe('undefined');
	});
});
