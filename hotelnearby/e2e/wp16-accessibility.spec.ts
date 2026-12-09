import { test, expect } from '@playwright/test';

const publicRoutes = ['/', '/accommodations', '/about', '/pricing', '/contact', '/blog', '/journal', '/privacy', '/terms'];

test.describe('WP16 public accessibility and mobile layout', () => {
  test('public pages fit a 375px viewport and expose a main landmark', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    for (const route of publicRoutes) {
      await page.goto(route);
      await expect(page.locator('main').first()).toBeVisible();
      const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
      expect(dimensions.content, `horizontal overflow on ${route}`).toBeLessThanOrEqual(dimensions.viewport + 1);
    }
  });

  test('skip link is keyboard reachable and moves focus to main content', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
  });

  test('login fields have accessible names and keyboard focus', async ({ page }) => {
    await page.goto('/login');
    const email = page.getByLabel('Email address');
    await expect(email).toBeVisible();
    await email.focus();
    await expect(email).toBeFocused();
    await expect(page.getByLabel('Password')).toBeVisible();
  });

  test('a published listing enquiry form has labelled fields and usable mobile width', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/accommodations');
    const firstListing = page.locator('a[href^="/accommodations/"]').first();
    if (!(await firstListing.count())) test.skip(true, 'No published listing is available in the test database.');
    await firstListing.click();
    await expect(page.getByLabel('Your name')).toBeVisible();
    await expect(page.getByLabel('Phone')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Message')).toBeVisible();
    const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
  });
});
