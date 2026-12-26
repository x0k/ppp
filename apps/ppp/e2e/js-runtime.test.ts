import { expect, test } from '@playwright/test';

import { runEditorProgram, runPaymentSystemSolution } from './helpers';

const solutionCode = `const PAYMENT_SYSTEM_TYPE = {
	PAYPAL: 'paypal',
	WEBMONEY: 'webmoney',
	CAT_BANK: 'cat-bank'
};

export function payment(type, base, amount) {
	switch (type) {
		case PAYMENT_SYSTEM_TYPE.PAYPAL:
			return base + amount;
		case PAYMENT_SYSTEM_TYPE.WEBMONEY:
			return base + 2 * amount;
		case PAYMENT_SYSTEM_TYPE.CAT_BANK:
			return base * amount;
		default:
			throw new Error('Unknown payment type');
	}
}
`;

test('runs the default JavaScript program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runEditorProgram(page, 'JavaScript');
	expect(errors).toEqual([]);
});

test('runs JavaScript payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runPaymentSystemSolution(page, 'javascript', 'JavaScript', solutionCode);
	expect(errors).toEqual([]);
});
