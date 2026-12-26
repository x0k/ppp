import { expect, test } from '@playwright/test';

import { openPaymentSystemSolution } from './helpers';

const solutionCode = `package solution

type SystemType int

const (
	PayPal SystemType = iota
	WebMoney
	CatBank
)

func Payment(tp SystemType, base int, amount int) int {
	switch tp {
	case PayPal:
		return base + amount
	case WebMoney:
		return base + 2*amount
	case CatBank:
		return base * amount
	}
	return 0
}
`;

test('runs the default Go program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});

	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();

	await page.locator('details.dropdown summary').click();
	await page.getByRole('button', { name: /^Go$/ }).click();
	await expect(page.locator('details.dropdown summary')).toContainText('Go');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('Hello, World!', { timeout: 120_000 });
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('runs Go payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await openPaymentSystemSolution(page, 'go', 'Go', solutionCode);

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.getByText('3/3')).toBeVisible({ timeout: 120_000 });
	expect(errors).toEqual([]);
});
