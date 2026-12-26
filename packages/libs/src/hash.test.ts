import { describe, expect, it } from 'vitest';

import { hashString } from './hash.js';

describe('hashString', () => {
	it('hashes a string to a hex SHA-256 digest', async () => {
		expect(await hashString('hello')).toBe(
			'2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824'
		);
	});
});
