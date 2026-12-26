import { expect, test } from '@playwright/test';

test('renders the home page and navigates to problems', async ({ page }) => {
	await page.goto('/');

	await expect(page.getByText('Work in progress.')).toBeVisible();
	await page.getByRole('link', { name: 'Problems' }).click();

	await expect(page).toHaveURL(/\/problems\/$/);
	await expect(page.getByRole('link', { name: 'Payment system' })).toBeVisible();
});
