import { expect, test } from '@playwright/test';

import { runEditorProgram, runPaymentSystemSolution } from './helpers';

const solutionCode = `PaymentSystemType = {
	PayPal = 'paypal',
	WebMoney = 'webmoney',
	CatBank = 'cat-bank'
}

function payment(tp, base, amount)
	if tp == PaymentSystemType.PayPal then
		return base + amount
	elseif tp == PaymentSystemType.WebMoney then
		return base + 2 * amount
	elseif tp == PaymentSystemType.CatBank then
		return base * amount
	end
	error("Unknown payment type")
end
`;

test('runs the default Lua program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runEditorProgram(page, 'Lua');
	expect(errors).toEqual([]);
});

test('runs Lua payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runPaymentSystemSolution(page, 'lua', 'Lua', solutionCode);
	expect(errors).toEqual([]);
});
