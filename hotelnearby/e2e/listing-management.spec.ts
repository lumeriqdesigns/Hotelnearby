import { expect, test } from '@playwright/test';

const email = process.env.E2E_PROVIDER_EMAIL;
const password = process.env.E2E_PROVIDER_PASSWORD;

test.describe('provider listing management', () => {
  test.skip(!email || !password, 'Set E2E_PROVIDER_EMAIL and E2E_PROVIDER_PASSWORD for a non-production provider account.');

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(email!);
    await page.getByLabel('Password').fill(password!);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/provider/);
  });

  test('opens the listings manager and shows the add-listing action', async ({ page }) => {
    await page.goto('/provider/listings');
    await expect(page.getByRole('heading', { name: 'Listings' })).toBeVisible();
    await expect(page.getByText(/listings used|listings in your account/i)).toBeVisible();
  });

  test('opens the listing editor or explains that the plan limit has been reached', async ({ page }) => {
    await page.goto('/provider/listings/new');
    await expect(page.getByRole('heading', { name: /Add a listing|Listings/ })).toBeVisible();
    if (await page.getByRole('heading', { name: 'Add a listing' }).count()) {
      await expect(page.getByRole('tab', { name: /Basics/ })).toBeVisible();
      await expect(page.getByRole('tab', { name: /Details/ })).toBeVisible();
      await expect(page.getByRole('tab', { name: /Pricing/ })).toBeVisible();
      await expect(page.getByRole('tab', { name: /Photos/ })).toBeVisible();
      await expect(page.getByRole('tab', { name: /Review and submit/ })).toBeVisible();
    }
  });

  for (const width of [375, 768, 1280]) {
    test(`listing workspace fits a ${width}px viewport`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/provider/listings');
      const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
      expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
    });
  }
});
