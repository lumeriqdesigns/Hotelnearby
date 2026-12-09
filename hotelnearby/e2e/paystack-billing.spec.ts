import { expect, test, type Page } from '@playwright/test';

const email = process.env.E2E_PROVIDER_EMAIL;
const password = process.env.E2E_PROVIDER_PASSWORD;
const cancelEmail = process.env.E2E_CANCEL_PROVIDER_EMAIL;
const cancelPassword = process.env.E2E_CANCEL_PROVIDER_PASSWORD;
const changeEmail = process.env.E2E_CHANGE_PROVIDER_EMAIL;
const changePassword = process.env.E2E_CHANGE_PROVIDER_PASSWORD;
const runPaystack = process.env.E2E_PAYSTACK_RUN === 'true';
const successReference = process.env.PAYSTACK_TEST_SUCCESS_REFERENCE;
const failedReference = process.env.PAYSTACK_TEST_FAILED_REFERENCE;

async function login(page: Page, userEmail: string, userPassword: string) {
  await page.goto('/login');
  if (await page.getByLabel('Email address').count()) {
    await page.getByLabel('Email address').fill(userEmail);
    await page.getByLabel('Password').fill(userPassword);
    await page.getByRole('button', { name: 'Sign in' }).click();
  }
  await expect(page).toHaveURL(/\/provider/);
}

test.describe('Paystack billing', () => {
  test.skip(!runPaystack, 'Set E2E_PAYSTACK_RUN=true and use dedicated non-production Paystack test accounts.');

  test('billing checkout lists both database plans and redirects to hosted Paystack', async ({ page }) => {
    test.skip(!email || !password, 'Set E2E_PROVIDER_EMAIL and E2E_PROVIDER_PASSWORD.');
    await login(page, email!, password!);
    await page.goto('/provider/billing');
    await expect(page.getByRole('heading', { name: 'Choose your plan' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Listed', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Featured', exact: true })).toBeVisible();
    const checkout = page.getByRole('button', { name: /Continue to secure checkout|Continue with this plan/ }).first();
    await expect(checkout).toBeVisible();
    await checkout.click();
    await expect(page).toHaveURL(/https:\/\/checkout\.paystack\.com\//, { timeout: 30000 });
  });

  test('successful test-card callback waits for webhook activation and converts the trial row', async ({ page }) => {
    test.skip(!email || !password || !successReference, 'Set provider credentials and PAYSTACK_TEST_SUCCESS_REFERENCE after a successful test-card checkout from a trial.');
    await login(page, email!, password!);
    await page.goto(`/provider/billing/callback?reference=${encodeURIComponent(successReference!)}`);
    await expect(page.getByRole('heading', { name: /Payment received, activating your plan|Your plan is active/ })).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/Current subscription status: active|is now active/)).toBeVisible({ timeout: 90000 });
  });

  test('declined test-card callback never grants paid access', async ({ page }) => {
    test.skip(!email || !password || !failedReference, 'Set provider credentials and PAYSTACK_TEST_FAILED_REFERENCE after a declined test-card transaction.');
    await login(page, email!, password!);
    await page.goto(`/provider/billing/callback?reference=${encodeURIComponent(failedReference!)}`);
    await expect(page.getByRole('heading', { name: 'Payment not confirmed yet' })).toBeVisible();
  });

  test('provider can schedule cancellation at period end', async ({ page }) => {
    test.skip(!cancelEmail || !cancelPassword, 'Set a dedicated E2E_CANCEL_PROVIDER_EMAIL/PASSWORD with an active test subscription.');
    await login(page, cancelEmail!, cancelPassword!);
    await page.goto('/provider/billing');
    const cancel = page.getByRole('button', { name: 'Cancel at period end' });
    await expect(cancel).toBeVisible();
    await cancel.click();
    await expect(page.getByText(/set not to renew/i)).toBeVisible({ timeout: 30000 });
  });

  test('provider can schedule an upgrade or downgrade at renewal', async ({ page }) => {
    test.skip(!changeEmail || !changePassword, 'Set a separate E2E_CHANGE_PROVIDER_EMAIL/PASSWORD with an active test subscription and reusable authorization.');
    await login(page, changeEmail!, changePassword!);
    await page.goto('/provider/billing');
    const change = page.getByRole('button', { name: /Upgrade at next renewal|Downgrade at next renewal/ }).first();
    await expect(change).toBeVisible();
    await change.click();
    await expect(page.getByText(/scheduled for the next renewal/i)).toBeVisible({ timeout: 30000 });
  });
});
