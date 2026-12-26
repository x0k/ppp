import { expect, test } from '@playwright/test';

import { openPaymentSystemSolution } from './helpers';

const solutionCode = `pub type PaymentSystemType {
  PayPal
  WebMoney
  CatBank
}

pub fn payment(tp: PaymentSystemType, base: Int, amount: Int) -> Int {
  case tp {
    PayPal -> base + amount
    WebMoney -> base + 2 * amount
    CatBank -> base * amount
  }
}
`;

test('runs the default Gleam program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});

	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();

	await page.locator('details.dropdown summary').click();
	await page.getByRole('button', { name: /^Gleam$/ }).click();
	await expect(page.locator('details.dropdown summary')).toContainText('Gleam');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('Hello, World!', { timeout: 120_000 });
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('runs Gleam payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await openPaymentSystemSolution(page, 'gleam', 'Gleam', solutionCode);

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.getByText('3/3')).toBeVisible({ timeout: 120_000 });
	expect(errors).toEqual([]);
});
