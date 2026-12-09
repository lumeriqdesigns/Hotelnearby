import { test, expect } from '@playwright/test';

test.describe('public visitor experience', () => {
  test('accommodations search filters are reflected in the URL', async ({ page }) => {
    await page.goto('/accommodations');
    await expect(page.getByRole('heading', { name: 'Accommodations' })).toBeVisible();
    await page.getByPlaceholder('Search accommodation').fill('Riverside');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page).toHaveURL(/q=Riverside/);
  });

  test('unknown town route returns not found', async ({ page }) => {
    const response = await page.goto('/locations/this-town-does-not-exist');
    expect(response?.status()).toBe(404);
  });

  test('unknown accommodation route returns not found', async ({ page }) => {
    const response = await page.goto('/accommodations/not-a-real-property-slug');
    expect(response?.status()).toBe(404);
  });
});
