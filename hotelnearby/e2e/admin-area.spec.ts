import { expect, test } from '@playwright/test';

const email = process.env.E2E_ADMIN_EMAIL;
const password = process.env.E2E_ADMIN_PASSWORD;
const configured = Boolean(email && password);

test.describe('admin area', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(!configured, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD for a non-production admin account.');

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(email!);
    await page.getByLabel('Password').fill(password!);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/admin/);
  });

  for (const [path, heading] of [
    ['/admin', 'Overview'], ['/admin/providers', 'Providers'], ['/admin/listings', 'Listings review'],
    ['/admin/enquiries', 'Enquiries'], ['/admin/messages', 'Contact messages'], ['/admin/plans', 'Plans editor'],
    ['/admin/locations', 'Locations manager'], ['/admin/settings', 'Settings'], ['/admin/legal', 'Legal documents'],
    ['/admin/emails', 'Email log'], ['/admin/payments', 'Payments'],
  ]) {
    test(`admin can open ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    });
  }
});
