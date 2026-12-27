import { expect, type Page } from '@playwright/test';

export function collectPageErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	return errors;
}

export async function confirmRuntimeDownload(page: Page) {
	await expect(page.getByText('Download runtime?')).toBeVisible();
	await page.getByRole('button', { name: 'Continue', exact: true }).click();
	await expect(page.getByText('Download runtime?')).toHaveCount(0);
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

export async function runPaymentSystemSolution(
	page: Page,
	lang: string,
	title: string,
	code: string
): Promise<string[]> {
	const errors = await openPaymentSystemSolution(page, lang, title, code);
	await page.getByRole('button', { name: /Run/i }).click();
	await confirmRuntimeDownload(page);
	await expect(page.getByText('3/3')).toBeVisible({ timeout: 120_000 });
	return errors;
}

export async function runEditorProgram(page: Page, title: string): Promise<string[]> {
	const errors = collectPageErrors(page);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();

	await page.locator('details.dropdown summary').click();
	await page.getByRole('button', { name: title, exact: true }).click();
	await expect(page.locator('details.dropdown summary')).toContainText(title);

	await page.getByRole('button', { name: /Run/i }).click();
	await confirmRuntimeDownload(page);
	await expect(page.locator('.xterm-rows')).toContainText('Hello, World!', { timeout: 120_000 });
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	return errors;
}
