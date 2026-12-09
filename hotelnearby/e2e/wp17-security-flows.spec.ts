import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const providerEmail = process.env.E2E_PROVIDER_EMAIL;
const providerPassword = process.env.E2E_PROVIDER_PASSWORD;
const adminEmail = process.env.E2E_ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const listingSlug = process.env.E2E_LISTING_SLUG;
const pendingListingId = process.env.E2E_PENDING_LISTING_ID;
const pendingListingSlug = process.env.E2E_PENDING_LISTING_SLUG;
const pendingListingTitle = process.env.E2E_PENDING_LISTING_TITLE;
const lapsedListingSlug = process.env.E2E_LAPSED_LISTING_SLUG;

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.describe('WP17 security and lifecycle browser flows', () => {
  test('new provider signs up, completes onboarding, starts a trial and creates a first listing', async ({ page }) => {
    test.setTimeout(90_000);
    test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY, 'Requires a dedicated disposable Supabase project for creating and cleaning up the test identity.');
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const admin = createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
    const suffix = crypto.randomUUID();
    const email = `wp17-${suffix}@example.com`;
    const password = `Hotelnearby-${suffix.slice(0, 8)}-Aa9!`;
    const phone = `+2348${String(Math.floor(Math.random() * 1_000_000_000)).padStart(9, '0')}`;
    let userId: string | null = null;
    try {
      await page.goto('/register');
      await page.getByLabel('Full name').fill('WP17 E2E Provider');
      await page.getByLabel('Business name').fill(`WP17 Hotel ${suffix.slice(0, 8)}`);
      await page.getByLabel('Nigerian phone number').fill(phone);
      await page.getByLabel('Email address').fill(email);
      await page.getByLabel('Create password').fill(password);
      await page.getByLabel('Confirm password').fill(password);
      await page.locator('input[name="termsAccepted"]').check();
      await page.getByRole('button', { name: 'Create provider account' }).click();
      await expect(page).toHaveURL(/\/login\?reason=check-email/);

      const { data: users, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (listError) throw listError;
      const created = users.users.find((user) => user.email?.toLowerCase() === email.toLowerCase());
      if (!created) throw new Error('The sign-up flow did not create the expected test user.');
      userId = created.id;
      // Confirm only this disposable test identity so the browser can complete the post-signup journey.
      const { error: confirmError } = await admin.auth.admin.updateUserById(userId, { email_confirm: true });
      if (confirmError) throw confirmError;

      await signIn(page, email, password);
      await expect(page).toHaveURL(/\/provider\/onboarding/);
      await page.getByLabel('Business name').fill(`WP17 Hotel ${suffix.slice(0, 8)}`);
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByLabel('Contact phone').fill(phone);
      await page.getByLabel('Business address').fill('12 Test Street, GRA');
      await page.getByLabel('Town').selectOption({ index: 1 });
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Finish setup' }).click();
      await expect(page).toHaveURL(/\/provider$/);
      await page.getByRole('button', { name: /Start Listed trial/ }).click();
      await expect(page.getByText(/Free trial/).first()).toBeVisible({ timeout: 15000 });

      await page.goto('/provider/listings/new');
      const listingTitle = `WP17 First Listing ${suffix.slice(0, 8)}`;
      await page.getByLabel('Listing title').fill(listingTitle);
      await page.locator('select[aria-label="Town"]').selectOption({ index: 1 });
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(page).toHaveURL(/\/provider\/listings\/[0-9a-f-]{36}/i, { timeout: 15000 });
      await expect(page.getByLabel('Listing title')).toHaveValue(listingTitle);
    } finally {
      if (userId) {
        await admin.from('trial_claims').delete().eq('email_normalized', email.toLowerCase());
        await admin.from('trial_claims').delete().eq('phone_normalized', phone);
        await admin.from('email_outbox').delete().eq('to_email', email.toLowerCase());
        await admin.from('rate_limits').delete().like('key', `%user:${userId}%`);
        await admin.auth.admin.deleteUser(userId);
      }
    }
  });
  test('security headers are present on public pages', async ({ request }) => {
    const response = await request.get('/');
    expect(response.ok()).toBeTruthy();
    const headers = response.headers();
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['content-security-policy']).toContain("'strict-dynamic'");
    expect(headers['content-security-policy']).toMatch(/'nonce-[A-Za-z0-9+/=]+'/);
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy']).toContain('geolocation=(self)');
    expect(headers['x-frame-options']).toBe('DENY');
  });
  test('visitor enquiry reaches the owning provider inbox', async ({ page }) => {
    test.skip(!providerEmail || !providerPassword || !listingSlug, 'Configure an active provider account and its approved listing slug in the disposable E2E project.');
    const uniqueMessage = `WP17 browser enquiry ${Date.now()}`;
    await page.goto(`/accommodations/${listingSlug}`);
    await page.getByLabel('Your name').fill('WP17 Test Visitor');
    await page.getByLabel('Phone').fill('+2348012345678');
    await page.getByLabel('Email').fill('wp17-visitor@example.invalid');
    await page.getByLabel('Message').fill(uniqueMessage);
    await page.getByLabel(/I agree that my details/).check();
    await page.getByRole('button', { name: 'Send an enquiry' }).click();
    await expect(page.getByRole('heading', { name: 'Enquiry sent' })).toBeVisible();
    await signIn(page, providerEmail!, providerPassword!);
    await page.goto('/provider/enquiries');
    await page.getByPlaceholder('Search name or message').fill(uniqueMessage);
    await expect(page.getByText(uniqueMessage)).toBeVisible({ timeout: 15000 });
  });

  test('admin approval makes the pending listing publicly visible', async ({ page }) => {
    test.skip(!adminEmail || !adminPassword || !pendingListingId || !pendingListingSlug || !pendingListingTitle, 'Configure a pending listing fixture and non-production admin credentials.');
    await signIn(page, adminEmail!, adminPassword!);
    await page.goto(`/admin/listings/${pendingListingId}`);
    await page.getByRole('button', { name: 'Approve listing' }).click();
    await page.goto(`/accommodations/${pendingListingSlug}`);
    await expect(page.getByRole('heading', { name: pendingListingTitle!, level: 1 })).toBeVisible();
  });

  test('lapsed subscription listing is hidden from public visitors', async ({ page }) => {
    test.skip(!lapsedListingSlug, 'Configure a listing whose provider has an expired trial/subscription in the disposable E2E project.');
    const response = await page.goto(`/accommodations/${lapsedListingSlug}`);
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/not found|could not find/i)).toBeVisible();
  });
});
