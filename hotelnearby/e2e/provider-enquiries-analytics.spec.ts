import { expect, test, type Page } from '@playwright/test';

const run = process.env.E2E_WP11_RUN === 'true';
const providerEmail = process.env.E2E_PROVIDER_EMAIL;
const providerPassword = process.env.E2E_PROVIDER_PASSWORD;
const featuredEmail = process.env.E2E_FEATURED_PROVIDER_EMAIL;
const featuredPassword = process.env.E2E_FEATURED_PROVIDER_PASSWORD;
const listedEmail = process.env.E2E_LISTED_PROVIDER_EMAIL;
const listedPassword = process.env.E2E_LISTED_PROVIDER_PASSWORD;
const enquiryId = process.env.E2E_WP11_ENQUIRY_ID;

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/provider/);
}

test.describe('WP11 provider enquiries and analytics', () => {
  test.skip(!run, 'Set E2E_WP11_RUN=true and use dedicated non-production provider accounts.');

  test('provider inbox exposes status tabs, search and listing filter', async ({ page }) => {
    test.skip(!providerEmail || !providerPassword, 'Set E2E_PROVIDER_EMAIL and E2E_PROVIDER_PASSWORD.');
    await login(page, providerEmail!, providerPassword!);
    await page.goto('/provider/enquiries');
    for (const tab of ['All', 'New', 'Contacted', 'Closed', 'Spam']) {
      await expect(page.getByRole('link', { name: new RegExp(`^${tab}`) })).toBeVisible();
    }
    await expect(page.getByPlaceholder('Search name or message')).toBeVisible();
    await expect(page.getByLabel('Filter by listing')).toBeVisible();
  });

  test('opening a seeded enquiry displays its details and status actions', async ({ page }) => {
    test.skip(!providerEmail || !providerPassword || !enquiryId, 'Set provider credentials and E2E_WP11_ENQUIRY_ID for an enquiry owned by that provider.');
    await login(page, providerEmail!, providerPassword!);
    await page.goto(`/provider/enquiries?id=${encodeURIComponent(enquiryId!)}`);
    await expect(page.getByText('Enquiry details')).toBeVisible();
    await expect(page.getByRole('button', { name: /Mark contacted|Close enquiry|Mark spam/ }).first()).toBeVisible();
  });

  test('Featured provider can switch analytics periods', async ({ page }) => {
    test.skip(!featuredEmail || !featuredPassword, 'Set E2E_FEATURED_PROVIDER_EMAIL and E2E_FEATURED_PROVIDER_PASSWORD.');
    await login(page, featuredEmail!, featuredPassword!);
    await page.goto('/provider/analytics');
    await expect(page.getByRole('heading', { name: 'Analytics' })).toBeVisible();
    await page.getByRole('link', { name: '7 days' }).click();
    await expect(page.getByText('Per-listing activity · last 7 days')).toBeVisible();
    await page.getByRole('link', { name: '90 days' }).click();
    await expect(page.getByText('Per-listing activity · last 90 days')).toBeVisible();
  });

  test('Listed provider sees the Featured analytics upgrade preview', async ({ page }) => {
    test.skip(!listedEmail || !listedPassword, 'Set E2E_LISTED_PROVIDER_EMAIL and E2E_LISTED_PROVIDER_PASSWORD.');
    await login(page, listedEmail!, listedPassword!);
    await page.goto('/provider/analytics');
    await expect(page.getByRole('heading', { name: 'Analytics is part of Featured' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Explore Featured/ })).toHaveAttribute('href', '/provider/billing');
  });
});
