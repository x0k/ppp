import { expect, test } from '@playwright/test';

import { confirmRuntimeDownload, openPaymentSystemSolution } from './helpers';

const referenceCode = `const enum PaymentSystemType {
	PayPal = 'paypal',
	WebMoney = 'webmoney',
	CatBank = 'cat-bank'
}

interface PaymentSystem {
	payment(amount: number): number;
}

type PaymentSystemFactory = (base: number) => PaymentSystem;

const paymentSystemFactories: Record<PaymentSystemType, PaymentSystemFactory> = {
	[PaymentSystemType.PayPal]: (base) => ({
		payment: (amount: number) => base + amount
	}),
	[PaymentSystemType.WebMoney]: (base) => ({
		payment: (amount: number) => base + 2 * amount
	}),
	[PaymentSystemType.CatBank]: (base) => ({
		payment: (amount: number) => base * amount
	})
};

export function payment(type: PaymentSystemType, base: number, amount: number): number {
	return paymentSystemFactories[type](base).payment(amount);
}
`;

test('runs TypeScript payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await openPaymentSystemSolution(page, 'typescript', 'TypeScript', referenceCode);

	await page.getByRole('button', { name: /Run/i }).click();
	await confirmRuntimeDownload(page);
	await expect(page.getByText('3/3')).toBeVisible({ timeout: 120_000 });
	expect(errors).toEqual([]);
});

test('runs a TypeScript program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});

	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();

	await page.locator('details.dropdown summary').click();
	await page.getByRole('button', { name: /^TypeScript$/ }).click();
	await expect(page.locator('details.dropdown summary')).toContainText('TypeScript');

	await page.getByRole('button', { name: /Run/i }).click();
	await confirmRuntimeDownload(page);
	await expect(page.locator('.xterm-rows')).toContainText('Hello, World!', { timeout: 120_000 });
	expect(errors).toEqual([]);
});
