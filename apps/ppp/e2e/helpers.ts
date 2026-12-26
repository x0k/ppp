import { expect, type Page } from '@playwright/test';

export function collectPageErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	return errors;
}

export async function openPaymentSystemSolution(
	page: Page,
	lang: string,
	title: string,
	code: string
): Promise<string[]> {
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code, lang }) => {
			sessionStorage.setItem(
				`test-editor-content-/problems/payment-system/-${lang}`,
				JSON.stringify(code)
			);
			localStorage.setItem('test-editor-lang', JSON.stringify(lang));
		},
		{ code, lang }
	);
	await page.goto('/problems/payment-system/');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText(title);
	return errors;
}
