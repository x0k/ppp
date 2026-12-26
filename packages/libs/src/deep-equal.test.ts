import { describe, expect, it } from 'vitest';

import { isDeepEqual } from './deep-equal.js';

describe('isDeepEqual', () => {
	it('compares primitives and treats NaN as equal to NaN', () => {
		expect(isDeepEqual(1, 1)).toBe(true);
		expect(isDeepEqual('a', 'b')).toBe(false);
		expect(isDeepEqual(null, undefined)).toBe(false);
		expect(isDeepEqual(NaN, NaN)).toBe(true);
	});

	it('compares nested objects and checks keys on both sides', () => {
		expect(isDeepEqual({ a: 1, b: { c: [1, 2] } }, { a: 1, b: { c: [1, 2] } })).toBe(true);
		expect(isDeepEqual({ a: 1, b: { c: [1, 2] } }, { a: 1, b: { c: [1, 3] } })).toBe(false);
		expect(isDeepEqual({ a: 1 }, { a: 1, b: undefined })).toBe(false);
		expect(isDeepEqual({ a: 1, b: undefined }, { a: 1 })).toBe(false);
	});

	it('compares arrays element by element', () => {
		expect(isDeepEqual([1, [2, 3]], [1, [2, 3]])).toBe(true);
		expect(isDeepEqual([1, 2], [2, 1])).toBe(false);
		expect(isDeepEqual([1, 2], [1, 2, 3])).toBe(false);
	});

	it('distinguishes arrays from objects', () => {
		expect(isDeepEqual([], {})).toBe(false);
		expect(isDeepEqual({}, [])).toBe(false);
		expect(isDeepEqual({ a: [1] }, { a: { 0: 1 } })).toBe(false);
	});
});
