import { expect, test } from '@playwright/test';

test.describe('WP8 marketing and legal pages', () => {
  test('home page presents the visitor search', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Where are you staying?' })).toBeVisible();
    await expect(page.getByRole('button', { name: /search accommodations/i })).toBeVisible();
  });

  test('about page explains the direct-contact model', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByRole('heading', { name: /what hotelnearby does not do/i })).toBeVisible();
    await expect(page.getByText(/does not take room bookings or payments for rooms/i)).toBeVisible();
    await expect(page.getByText('[FOUNDER TO WRITE]', { exact: true })).toBeVisible();
  });

  test('contact page shows the message form', async ({ page }) => {
    await page.goto('/contact');
    await expect(page.getByRole('heading', { name: 'How can we help?' })).toBeVisible();
    await expect(page.getByLabel('Your name')).toBeVisible();
    await expect(page.getByLabel('Email address')).toBeVisible();
    await expect(page.getByLabel('Your message')).toBeVisible();
  });

  test('pricing page loads without hardcoded plan assumptions', async ({ page }) => {
    await page.goto('/pricing');
    await expect(page.getByRole('heading', { name: /plans that fit the way you work/i })).toBeVisible();
    await expect(page.getByText(/14-day free trial, once per person, no card needed/i)).toBeVisible();
  });

  test('legal pages show a document or the update notice', async ({ page }) => {
    for (const route of ['/privacy', '/terms']) {
      await page.goto(route);
      await expect(page.getByRole('heading', { name: /privacy policy|terms/i }).first()).toBeVisible();
      await expect(page.getByText(/version|being updated/i).first()).toBeVisible();
    }
  });
});
