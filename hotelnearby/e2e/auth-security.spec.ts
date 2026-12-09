import { expect, test, type Page } from '@playwright/test';

const providerEmail = process.env.E2E_PROVIDER_EMAIL;
const providerPassword = process.env.E2E_PROVIDER_PASSWORD;
const adminEmail = process.env.E2E_ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const suspendedEmail = process.env.E2E_SUSPENDED_EMAIL;
const suspendedPassword = process.env.E2E_SUSPENDED_PASSWORD;
const hasProvider = Boolean(providerEmail && providerPassword);
const hasAdmin = Boolean(adminEmail && adminPassword);

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}


test('reset-password is gated without a valid recovery session', async ({ page }) => {
  await page.goto('/reset-password');
  await expect(page).toHaveURL(/\/auth\/link-expired/);
  await expect(page.getByRole('heading', { name: 'This link is no longer valid' })).toBeVisible();
});

test('callback without a code offers fresh links', async ({ page }) => {
  await page.goto('/auth/callback');
  await expect(page).toHaveURL(/\/auth\/link-expired/);
  await expect(page.getByRole('heading', { name: 'This link is no longer valid' })).toBeVisible();
});

test.describe('public auth route protection', () => {
  test('redirects all alternate admin sign-in paths to /login', async ({ page }) => {
    for (const path of ['/admin-login', '/admin/login', '/login/admin', '/signin', '/sign-in', '/administrator', '/wp-admin']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    }
  });

  test('signed-out /admin redirects without a next parameter', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login$/);
    expect(new URL(page.url()).searchParams.has('next')).toBe(false);
  });
});

test.describe('provider access', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(!hasProvider, 'Set E2E_PROVIDER_EMAIL and E2E_PROVIDER_PASSWORD for a non-production provider test account.');

  test('provider is redirected away from admin and back to provider dashboard', async ({ page }) => {
    await signIn(page, providerEmail!, providerPassword!);
    await expect(page).toHaveURL(/\/provider/);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/provider/);
  });

  for (const next of ['//evil.com', 'https://evil.com', '/%5Cevil.com']) {
    test(`ignores unsafe next=${next}`, async ({ page }) => {
      await page.goto(`/login?next=${encodeURIComponent(next)}`);
      await page.getByLabel('Email address').fill(providerEmail!);
      await page.getByLabel('Password').fill(providerPassword!);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page).toHaveURL(/\/provider/);
    });
  }

  test('global sign-out returns to the signed-out notice', async ({ page }) => {
    await signIn(page, providerEmail!, providerPassword!);
    await page.goto('/');
    await page.locator('header details summary').click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login\?reason=signed-out/);
  });

  test('provider cannot promote their profile through the browser REST API', async ({ page }) => {
    await signIn(page, providerEmail!, providerPassword!);
    await expect(page).toHaveURL(/\/provider/);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    const cookies = await page.context().cookies(supabaseUrl);
    const authCookies = cookies.filter((cookie) => /^sb-.+-auth-token(?:\.\d+)?$/.test(cookie.name)).sort((a, b) => a.name.localeCompare(b.name));
    const encoded = decodeURIComponent(authCookies.map((cookie) => cookie.value).join(''));
    const decoded = encoded.startsWith('base64-') ? Buffer.from(encoded.slice(7), 'base64').toString('utf8') : encoded;
    const session = JSON.parse(decoded) as { access_token?: string; user?: { id?: string } };
    expect(session.access_token).toBeTruthy();
    expect(session.user?.id).toBeTruthy();
    const result = await page.evaluate(async ({ url, key, accessToken, userId }) => {
      const response = await fetch(`${url}/rest/v1/profiles?id=eq.${userId}`, {
        method: 'PATCH',
        headers: { apikey: key, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ role: 'admin' }),
      });
      const body = await response.text();
      const verify = await fetch(`${url}/rest/v1/profiles?id=eq.${userId}&select=role`, { headers: { apikey: key, Authorization: `Bearer ${accessToken}` } });
      const rows = await verify.json() as Array<{ role?: string }>;
      return { status: response.status, body, role: rows[0]?.role };
    }, { url: supabaseUrl, key: anonKey, accessToken: session.access_token!, userId: session.user!.id! });
    expect([204, 400, 401, 403]).toContain(result.status);
    expect(result.role).toBe('provider');
  });
});

test.describe('admin access', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(!hasAdmin, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD for a non-production admin test account.');
  test('admin is sent to /admin from login and provider routes', async ({ page }) => {
    await signIn(page, adminEmail!, adminPassword!);
    await expect(page).toHaveURL(/\/admin/);
    await page.goto('/provider');
    await expect(page).toHaveURL(/\/admin/);
    await page.goto('/login');
    await expect(page).toHaveURL(/\/admin/);
  });
});

test('wrong password and unknown email use the same credential error', async ({ page }) => {
  test.skip(!hasProvider, 'Set a valid E2E_PROVIDER_EMAIL and E2E_PROVIDER_PASSWORD to compare a real account with an unknown address.');
  const attempt = async (email: string, password: string) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill(password);
    const started = Date.now();
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    return { message: await page.getByRole('alert').innerText(), elapsed: Date.now() - started };
  };
  const known = await attempt(providerEmail || 'qa-provider@example.invalid', 'WrongPassword!1');
  const unknown = await attempt('unknown-user@example.invalid', 'WrongPassword!1');
  expect(known.message).toBe(unknown.message);
  expect(Math.abs(known.elapsed - unknown.elapsed)).toBeLessThan(2500);
});

test('suspended account is signed out and sees the inactive message', async ({ page }) => {
  test.skip(!suspendedEmail || !suspendedPassword, 'Set E2E_SUSPENDED_EMAIL and E2E_SUSPENDED_PASSWORD for a suspended test account.');
  await signIn(page, suspendedEmail!, suspendedPassword!);
  await expect(page.getByText(/This account is not active/i)).toBeVisible();
  const remainingAuthCookies = (await page.context().cookies(process.env.NEXT_PUBLIC_SUPABASE_URL || ''))
    .filter((cookie) => /^sb-.+-auth-token(?:\.\d+)?$/.test(cookie.name));
  expect(remainingAuthCookies).toHaveLength(0);
});

const onboardingEmail = process.env.E2E_ONBOARDING_EMAIL;
const onboardingPassword = process.env.E2E_ONBOARDING_PASSWORD;
test('new provider without a business row is sent to onboarding', async ({ page }) => {
  test.skip(!onboardingEmail || !onboardingPassword, 'Set E2E_ONBOARDING_EMAIL and E2E_ONBOARDING_PASSWORD for a non-production provider with no providers row.');
  await signIn(page, onboardingEmail!, onboardingPassword!);
  await expect(page).toHaveURL(/\/provider\/onboarding/);
  await expect(page.getByRole('heading', { name: 'Set up your business profile' })).toBeVisible();
  await expect(page.getByText('Your business', { exact: true })).toBeVisible();
});
