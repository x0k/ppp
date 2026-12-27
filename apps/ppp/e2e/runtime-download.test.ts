import { expect, test, type Page } from '@playwright/test';

import { collectPageErrors } from './helpers';

async function openEditor(page: Page, language: string, title: string, code: string) {
	await page.addInitScript(
		({ code, language }) => {
			localStorage.setItem('editor-lang', JSON.stringify(language));
			sessionStorage.setItem(`editor-content-${language}`, JSON.stringify(code));
		},
		{ code, language }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText(title);
}

function confirmationHeading(page: Page) {
	return page.getByText('Download runtime?');
}

test('shows an approximate download warning, cancels cleanly, and remembers approval', async ({
	page
}) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await openEditor(page, 'python', 'Python', `print("Hello, World!")`);

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(confirmationHeading(page)).toBeVisible();
	await expect(
		page.getByText('This runtime will download about 15 MiB of assets the first time it is used.')
	).toBeVisible();

	await page.getByRole('button', { name: 'Cancel', exact: true }).click();
	await expect(confirmationHeading(page)).toHaveCount(0);
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(confirmationHeading(page)).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(confirmationHeading(page)).toHaveCount(0);

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(confirmationHeading(page)).toBeVisible();
	await page.getByRole('button', { name: 'Continue', exact: true }).click();
	await expect(page.locator('.xterm-rows')).toContainText('Hello, World!', { timeout: 120_000 });
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');

	expect(await page.evaluate(() => localStorage.getItem('runtime-download-approved:python'))).toBe(
		'true'
	);

	await page.locator('details.dropdown summary').click();
	await page.getByRole('button', { name: 'JavaScript', exact: true }).click();
	await expect(page.locator('details.dropdown summary')).toContainText('JavaScript');
	await page.locator('details.dropdown summary').click();
	await page.getByRole('button', { name: 'Python', exact: true }).click();
	await expect(page.locator('details.dropdown summary')).toContainText('Python');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(confirmationHeading(page)).toHaveCount(0);
	await expect(page.locator('.xterm-rows')).toContainText('Hello, World!', { timeout: 120_000 });
	expect(errors).toEqual([]);
});

test('does not remember cancellation and skips the warning for small runtimes', async ({
	page
}) => {
	test.setTimeout(120_000);
	const errors = collectPageErrors(page);
	await openEditor(page, 'typescript', 'TypeScript', `console.log('Hello, World!');`);

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(confirmationHeading(page)).toBeVisible();
	await expect(page.getByText(/about 50 MiB/)).toBeVisible();
	await page.getByRole('button', { name: 'Cancel', exact: true }).click();
	await expect(confirmationHeading(page)).toHaveCount(0);

	await page.locator('details.dropdown summary').click();
	await page.getByRole('button', { name: 'JavaScript', exact: true }).click();
	await expect(page.locator('details.dropdown summary')).toContainText('JavaScript');
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('Hello, World!', { timeout: 60_000 });
	await expect(confirmationHeading(page)).toHaveCount(0);

	await page.locator('details.dropdown summary').click();
	await page.getByRole('button', { name: 'TypeScript', exact: true }).click();
	await expect(page.locator('details.dropdown summary')).toContainText('TypeScript');
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(confirmationHeading(page)).toBeVisible();
	expect(
		await page.evaluate(() => localStorage.getItem('runtime-download-approved:typescript'))
	).toBeNull();
	expect(errors).toEqual([]);
});
