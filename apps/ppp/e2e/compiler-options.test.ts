import { expect, test, type Page } from '@playwright/test';

import { collectPageErrors, confirmRuntimeDownload } from './helpers';

const javascriptCode = `console.log(this === globalThis ? 'classic-script' : 'module-code');`;

const pythonCode = `import sys
print(f"optimize={sys.flags.optimize} debug={__debug__} dev={sys.flags.dev_mode}")`;

const goCode = `package main

func main() {
	buf := make([]byte, 4<<20)
	sum := 0
	for i := 0; i < 1000000; i++ {
		sum += i
	}
	println("allocated", len(buf), "sum", sum)
}
`;

const javascriptProblemSolution = `function payment(type, base, amount) {
  if (type === 'paypal') return base + amount;
  if (type === 'webmoney') return base + 2 * amount;
  return base * amount;
}
`;

async function openEditor(page: Page, language: string, title: string, code: string) {
	await page.addInitScript(
		({ code, language }) => {
			sessionStorage.setItem(`editor-content-${language}`, JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify(language));
		},
		{ code, language }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText(title);
}

async function localStorageValue(page: Page, key: string) {
	return await page.evaluate((key) => localStorage.getItem(key), key);
}

async function sessionStorageValue(page: Page, key: string) {
	return await page.evaluate((key) => sessionStorage.getItem(key), key);
}

test('saves and resets JavaScript source type from settings', async ({ page }) => {
	test.setTimeout(120_000);
	const errors = collectPageErrors(page);
	await openEditor(page, 'javascript', 'JavaScript', javascriptCode);

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('module-code', { timeout: 60_000 });
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const sourceType = page.locator('select[name=root_sourceType]');
	await expect(sourceType.locator('option:checked')).toHaveText('module');
	await expect
		.poll(() => localStorageValue(page, 'editor-compiler-options-javascript'))
		.toBe(JSON.stringify({ sourceType: 'module' }));

	await sourceType.selectOption({ label: 'script' });
	expect(await localStorageValue(page, 'editor-compiler-options-javascript')).toBe(
		JSON.stringify({ sourceType: 'module' })
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(sourceType.locator('option:checked')).toHaveText('module');

	await sourceType.selectOption({ label: 'script' });
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => localStorageValue(page, 'editor-compiler-options-javascript'))
		.toBe(JSON.stringify({ sourceType: 'script' }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('classic-script', { timeout: 60_000 });
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('saves and resets Python compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await openEditor(page, 'python', 'Python', pythonCode);

	await page.getByRole('button', { name: /Run/i }).click();
	await confirmRuntimeDownload(page);
	await expect(page.locator('.xterm-rows')).toContainText('optimize=0 debug=True dev=False', {
		timeout: 120_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const optimization = page.locator('select[name=root_optimization]');
	const devMode = page.locator('input[name=root_devMode]');
	await expect(optimization.locator('option:checked')).toHaveText('none');
	await expect(devMode).not.toBeChecked();
	await expect
		.poll(() => localStorageValue(page, 'editor-compiler-options-python'))
		.toBe(JSON.stringify({ optimization: 'none', devMode: false }));

	await optimization.selectOption({ label: 'O' });
	await devMode.check();
	expect(await localStorageValue(page, 'editor-compiler-options-python')).toBe(
		JSON.stringify({ optimization: 'none', devMode: false })
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(optimization.locator('option:checked')).toHaveText('none');
	await expect(devMode).not.toBeChecked();

	await optimization.selectOption({ label: 'O' });
	await devMode.check();
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => localStorageValue(page, 'editor-compiler-options-python'))
		.toBe(JSON.stringify({ optimization: 'O', devMode: true }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('optimize=1 debug=False dev=True', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors.filter((error) => !error.includes('DeprecationWarning'))).toEqual([]);
});

test('saves and resets Go compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await openEditor(page, 'go', 'Go', goCode);

	await page.getByRole('button', { name: /Run/i }).click();
	await confirmRuntimeDownload(page);
	await expect(page.locator('.xterm-rows')).toContainText('allocated 4194304 sum 499999500000', {
		timeout: 120_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const budget = page.locator('input[name=root_budget]');
	const maxMemoryMb = page.locator('input[name=root_maxMemoryMb]');
	await expect(budget).toHaveValue('0');
	await expect(maxMemoryMb).toHaveValue('0');
	await expect
		.poll(() => localStorageValue(page, 'editor-compiler-options-go'))
		.toBe(JSON.stringify({ budget: 0, maxMemoryMb: 0 }));

	await maxMemoryMb.fill('1');
	expect(await localStorageValue(page, 'editor-compiler-options-go')).toBe(
		JSON.stringify({ budget: 0, maxMemoryMb: 0 })
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(maxMemoryMb).toHaveValue('0');

	await maxMemoryMb.fill('1');
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => localStorageValue(page, 'editor-compiler-options-go'))
		.toBe(JSON.stringify({ budget: 0, maxMemoryMb: 1 }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText(/memory quota/i, { timeout: 60_000 });

	await page.getByRole('tab', { name: /settings/i }).click();
	await maxMemoryMb.fill('0');
	await budget.fill('100000');
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => localStorageValue(page, 'editor-compiler-options-go'))
		.toBe(JSON.stringify({ budget: 100000, maxMemoryMb: 0 }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText(/execution budget exhausted/i, {
		timeout: 60_000
	});
	await expect(page.locator('.xterm-rows')).toContainText('[ERROR]', { timeout: 10_000 });
	expect(errors.filter((error) => !/memory quota|execution budget exhausted/i.test(error))).toEqual(
		[]
	);
});

test('applies problem editor compiler options through the test worker', async ({ page }) => {
	test.setTimeout(120_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem(
				'test-editor-content-/problems/payment-system/-javascript',
				JSON.stringify(code)
			);
			localStorage.setItem('test-editor-lang', JSON.stringify('javascript'));
		},
		{ code: javascriptProblemSolution }
	);
	await page.goto('/problems/payment-system/');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('JavaScript');

	// Module mode cannot see classic script globals.
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.getByText('0/3')).toBeVisible({ timeout: 60_000 });
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const sourceType = page.locator('select[name=root_sourceType]');
	await expect(sourceType.locator('option:checked')).toHaveText('module');
	await sourceType.selectOption({ label: 'script' });
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() =>
			sessionStorageValue(page, 'test-editor-compiler-options-/problems/payment-system/-javascript')
		)
		.toBe(JSON.stringify({ sourceType: 'script' }));

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.getByText('3/3')).toBeVisible({ timeout: 60_000 });
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});
