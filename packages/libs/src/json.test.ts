import { describe, expect, it } from 'vitest';

import { stringify } from './json.js';

describe('stringify', () => {
	it('serializes values like JSON.stringify', () => {
		expect(stringify({ a: 1, b: 'x' })).toBe('{"a":1,"b":"x"}');
		expect(stringify({ a: 1 }, 2)).toBe('{\n  "a": 1\n}');
	});

	it('replaces circular references', () => {
		const obj: { name: string; self?: unknown } = { name: 'root' };
		obj.self = obj;
		expect(JSON.parse(stringify(obj)!)).toEqual({ name: 'root', self: '[Circular]' });

		const arr: unknown[] = [];
		arr.push(arr);
		expect(JSON.parse(stringify(arr)!)).toEqual(['[Circular]']);
	});
});
