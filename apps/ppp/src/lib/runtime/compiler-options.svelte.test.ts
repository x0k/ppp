import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';

import { LANGUAGES, Language } from '#lib/language.ts';

import CompilerOptionsHarness from './compiler-options.test-harness.svelte';
import { defaultCompilerOptions } from './compiler-options.ts';

describe('CompilerOptionsSettings', () => {
	for (const language of LANGUAGES) {
		it(`renders and saves defaults for ${language}`, async () => {
			const defaults = defaultCompilerOptions(language);
			const screen = await render(CompilerOptionsHarness, {
				language,
				initialValue: defaults
			});
			await expect.element(screen.getByRole('button', { name: /^save$/i })).toBeVisible();
			await screen.getByRole('button', { name: /^save$/i }).click();
			await expect
				.poll(() => JSON.parse(screen.getByTestId('value').element().textContent!))
				.toEqual(defaults);
		});
	}

	it('commits edited values on save and resets unsaved changes', async () => {
		const defaults = defaultCompilerOptions(Language.CSharp);
		const screen = await render(CompilerOptionsHarness, {
			language: Language.CSharp,
			initialValue: defaults
		});
		const libs = screen.getByRole('combobox', { name: /assemblies/i });
		const allowUnsafe = screen.getByRole('checkbox', { name: /allow unsafe/i });

		await libs.selectOptions('all');
		await allowUnsafe.click();
		await expect
			.poll(() => JSON.parse(screen.getByTestId('value').element().textContent!))
			.toEqual(defaults);

		await screen.getByRole('button', { name: /^reset$/i }).click();
		await expect
			.poll(() => (libs.element() as HTMLSelectElement).selectedOptions[0]?.textContent)
			.toBe('minimal');
		await expect.poll(() => (allowUnsafe.element() as HTMLInputElement).checked).toBe(false);

		await libs.selectOptions('all');
		await allowUnsafe.click();
		await screen.getByRole('button', { name: /^save$/i }).click();
		await expect
			.poll(() => JSON.parse(screen.getByTestId('value').element().textContent!))
			.toEqual({ ...defaults, libs: 'all', allowUnsafe: true });
	});
});
