import { expect, test } from '@playwright/test';

test('home page shows the guest search and links to provider sign in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /where are you staying/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /provider sign in/i })).toHaveAttribute('href', '/login');
});
