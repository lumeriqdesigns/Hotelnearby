import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

type AnyClient = SupabaseClient<any>;
type ProviderFixture = { user: User; client: AnyClient; email: string; phone: string | null };

const TEST_URL = process.env.SUPABASE_TEST_URL;
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY;
const TEST_SERVICE_ROLE_KEY = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
const TEST_PROJECT_REF = process.env.SUPABASE_TEST_PROJECT_REF;
const PRODUCTION_PROJECT_REF = process.env.SUPABASE_PRODUCTION_PROJECT_REF;
const DESTRUCTIVE_ALLOWED = process.env.SUPABASE_TEST_ALLOW_DESTRUCTIVE === 'true';

function assertSafeTestTarget(): void {
  if (process.env.NODE_ENV === 'production') throw new Error('WP2 database tests are forbidden in NODE_ENV=production.');
  const missing = [
    ['SUPABASE_TEST_URL', TEST_URL],
    ['SUPABASE_TEST_ANON_KEY', TEST_ANON_KEY],
    ['SUPABASE_TEST_SERVICE_ROLE_KEY', TEST_SERVICE_ROLE_KEY],
    ['SUPABASE_TEST_PROJECT_REF', TEST_PROJECT_REF],
    ['SUPABASE_PRODUCTION_PROJECT_REF', PRODUCTION_PROJECT_REF],
  ].filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) throw new Error(`WP2 tests require dedicated non-production settings: ${missing.join(', ')}.`);
  if (!DESTRUCTIVE_ALLOWED) throw new Error('Set SUPABASE_TEST_ALLOW_DESTRUCTIVE=true only for a disposable, non-production Supabase project.');

  const url = new URL(TEST_URL!);
  const hostRef = url.hostname.endsWith('.supabase.co') ? url.hostname.split('.')[0] : 'local';
  if (hostRef !== TEST_PROJECT_REF) {
    throw new Error(`Test URL project ref (${hostRef}) does not match SUPABASE_TEST_PROJECT_REF (${TEST_PROJECT_REF}).`);
  }
  if (TEST_PROJECT_REF === PRODUCTION_PROJECT_REF || url.hostname.includes(PRODUCTION_PROJECT_REF!)) {
    throw new Error('Refusing to run destructive WP2 tests against the configured production Supabase project.');
  }
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('The test Supabase URL must use HTTPS unless it is a local Supabase instance.');
  }
}

assertSafeTestTarget();

const admin = createClient(TEST_URL!, TEST_SERVICE_ROLE_KEY!, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});
const anon = createClient(TEST_URL!, TEST_ANON_KEY!, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});

const createdUsers: User[] = [];
const createdStorage: { bucket: string; path: string }[] = [];
const createdEmails: string[] = [];
const createdTrialEmails: string[] = [];
const createdPhones: string[] = [];
const createdPosts: string[] = [];
const createdSlugs: string[] = [];
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
let locationId = '';
let listedPlanId = '';
let featuredPlanId = '';
let adminFixture: ProviderFixture;

const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const future = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const past = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const uniqueSlug = (label: string) => `${label}-${suffix}-${Math.random().toString(36).slice(2, 6)}`.toLowerCase();
const uniquePhone = () => `+2348${String(Math.floor(Math.random() * 1_000_000_000)).padStart(9, '0')}`;
const normalizedEmail = (email: string) => email.toLowerCase().replace(/\+[^@]*@/, '@');

async function createProvider(options: {
  email?: string;
  phone?: string | null;
  termsAccepted?: boolean;
  plan?: 'listed' | 'featured' | null;
  subscriptionStatus?: 'trialing' | 'active' | 'past_due' | 'cancelled' | 'expired';
  trialEndsAt?: string;
  currentPeriodEnd?: string | null;
  metadataRole?: string;
} = {}): Promise<ProviderFixture> {
  const email = options.email ?? `provider-${Math.random().toString(36).slice(2, 9)}-${suffix}@hotelnearby.test`;
  const phone = options.phone === undefined ? uniquePhone() : options.phone;
  const password = `Test-only-${Math.random().toString(36).slice(2, 12)}-Aa9!`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: 'Hotelnearby Security Test',
      phone,
      terms_accepted: options.termsAccepted ?? true,
      terms_version: 'wp2-test',
      role: options.metadataRole ?? 'admin',
    },
  });
  if (error || !data.user) throw new Error(`Could not create test user: ${error?.message ?? 'No user returned'}`);
  createdUsers.push(data.user);
  createdEmails.push(email);
  createdTrialEmails.push(normalizedEmail(email));
  if (phone) createdPhones.push(phone);

  const { error: providerError } = await admin.from('providers').insert({
    id: data.user.id,
    business_name: `WP2 Test ${data.user.id.slice(0, 8)}`,
  });
  if (providerError) throw new Error(`Could not create test provider: ${providerError.message}`);

  if (options.plan) {
    const planId = options.plan === 'listed' ? listedPlanId : featuredPlanId;
    const status = options.subscriptionStatus ?? 'active';
    const { error: subscriptionError } = await admin.from('subscriptions').insert({
      provider_id: data.user.id,
      plan_id: planId,
      status,
      trial_started_at: status === 'trialing' ? past(1) : null,
      trial_ends_at: status === 'trialing' ? (options.trialEndsAt ?? future(14)) : null,
      current_period_start: status === 'active' || status === 'past_due' || status === 'cancelled' ? past(1) : null,
      current_period_end: options.currentPeriodEnd ?? (status === 'active' || status === 'past_due' || status === 'cancelled' ? future(30) : null),
    });
    if (subscriptionError) throw new Error(`Could not create test subscription: ${subscriptionError.message}`);
  }

  const client = createClient(TEST_URL!, TEST_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw new Error(`Could not sign in test user: ${signInError.message}`);
  return { user: data.user, client, email, phone };
}

async function createListing(
  provider: ProviderFixture,
  options: { status?: 'draft' | 'pending' | 'approved' | 'rejected'; isPaused?: boolean; slug?: string } = {},
) {
  const slug = options.slug ?? uniqueSlug('wp2-listing');
  createdSlugs.push(slug);
  const { data, error } = await admin.from('listings').insert({
    provider_id: provider.user.id,
    location_id: locationId,
    title: `WP2 security listing ${slug.slice(-8)}`,
    slug,
    status: options.status ?? 'draft',
    is_paused: options.isPaused ?? false,
  }).select('id, provider_id, status, is_paused, is_featured, rank').single();
  if (error || !data) throw new Error(`Could not create test listing: ${error?.message ?? 'No row returned'}`);
  return data;
}

async function uploadListingImage(provider: ProviderFixture, listingId: string, filename: string) {
  const path = `${provider.user.id}/${listingId}/${filename}`;
  const { data, error } = await provider.client.storage.from('listing-images').upload(path, png, {
    contentType: 'image/png',
    upsert: false,
  });
  if (!error) createdStorage.push({ bucket: 'listing-images', path });
  return { data, error, path };
}

async function expectNoRows(client: AnyClient, table: string, column: string, value: string) {
  const { data, error } = await client.from(table).select('*').eq(column, value);
  expect(error || (data ?? []).length === 0, `${table} must not expose rows to this provider`).toBeTruthy();
}

async function createTestEnquiry(listingId: string, providerId: string, consent = true) {
  return anon.from('enquiries').insert({
    listing_id: listingId,
    provider_id: providerId,
    visitor_name: 'Test Visitor',
    visitor_phone: '+2348031234567',
    visitor_email: `visitor-${suffix}@example.test`,
    message: 'This is a database security test enquiry.',
    consent,
  });
}

beforeAll(async () => {
  const [locationResult, listedResult, featuredResult] = await Promise.all([
    admin.from('locations').select('id').eq('is_active', true).limit(1).single(),
    admin.from('plans').select('id').eq('slug', 'listed').single(),
    admin.from('plans').select('id').eq('slug', 'featured').single(),
  ]);
  if (locationResult.error || !locationResult.data) throw new Error(`Migration seed is missing an active location: ${locationResult.error?.message}`);
  if (listedResult.error || !listedResult.data) throw new Error(`Migration seed is missing the Listed plan: ${listedResult.error?.message}`);
  if (featuredResult.error || !featuredResult.data) throw new Error(`Migration seed is missing the Featured plan: ${featuredResult.error?.message}`);
  locationId = locationResult.data.id;
  listedPlanId = listedResult.data.id;
  featuredPlanId = featuredResult.data.id;
  adminFixture = await createProvider();
  const { error } = await admin.from('profiles').update({ role: 'admin' }).eq('id', adminFixture.user.id);
  if (error) throw new Error(`Could not elevate disposable test admin using service role: ${error.message}`);
});

afterAll(async () => {
  // Remove Storage objects before deleting auth users; trial_claims deliberately survive
  // auth deletion in production, so test-owned claims are explicitly removed here.
  for (const bucket of ['listing-images', 'provider-logos']) {
    const paths = createdStorage.filter((item) => item.bucket === bucket).map((item) => item.path);
    if (paths.length) await admin.storage.from(bucket).remove(paths);
  }
  if (createdEmails.length) await admin.from('email_outbox').delete().in('to_email', createdEmails);
  await admin.from('rate_limits').delete().like('key', `%${suffix}%`);
  if (createdTrialEmails.length) await admin.from('trial_claims').delete().in('email_normalized', createdTrialEmails);
  if (createdPhones.length) await admin.from('trial_claims').delete().in('phone_normalized', createdPhones);
  if (createdPosts.length) await admin.from('posts').delete().in('id', createdPosts);
  if (createdSlugs.length) await admin.from('listings').delete().in('slug', createdSlugs);
  for (const user of createdUsers) await admin.auth.admin.deleteUser(user.id);
});

describe('Public schema RLS coverage', () => {
  it('proves every public table has row-level security enabled using pg_tables', async () => {
    const { data, error } = await admin.rpc('audit_public_table_rls');
    expect(error).toBeNull();
    expect(data).toBeTruthy();
    const missing = (data ?? []).filter((row: { row_security: boolean }) => row.row_security !== true);
    expect(missing).toEqual([]);
    expect((data ?? []).length).toBeGreaterThan(0);
  });
});

describe('Auth and roles', () => {
  it('forces every signup to role provider even when metadata requests admin', async () => {
    const provider = await createProvider({ metadataRole: 'admin' });
    const { data, error } = await admin.from('profiles').select('role').eq('id', provider.user.id).single();
    expect(error).toBeNull();
    expect(data?.role).toBe('provider');
  });

  it('prevents a provider from changing their own role to admin', async () => {
    const provider = await createProvider();
    const { error } = await provider.client.from('profiles').update({ role: 'admin' }).eq('id', provider.user.id);
    expect(error).toBeTruthy();
    const { data } = await admin.from('profiles').select('role').eq('id', provider.user.id).single();
    expect(data?.role).toBe('provider');
  });

  it('prevents an admin from changing a role through the API', async () => {
    const target = await createProvider();
    const { error } = await adminFixture.client.from('profiles').update({ role: 'admin' }).eq('id', target.user.id);
    expect(error).toBeTruthy();
    const { data } = await admin.from('profiles').select('role').eq('id', target.user.id).single();
    expect(data?.role).toBe('provider');
  });

  it('prevents a provider from changing their own account status', async () => {
    const provider = await createProvider();
    const { error } = await provider.client.from('profiles').update({ status: 'suspended' }).eq('id', provider.user.id);
    expect(error).toBeTruthy();
    const { data } = await admin.from('profiles').select('status').eq('id', provider.user.id).single();
    expect(data?.status).toBe('active');
  });

  it('allows an admin to change another user status', async () => {
    const provider = await createProvider();
    const { error } = await adminFixture.client.from('profiles').update({ status: 'suspended' }).eq('id', provider.user.id);
    expect(error).toBeNull();
    const { data } = await admin.from('profiles').select('status').eq('id', provider.user.id).single();
    expect(data?.status).toBe('suspended');
  });

  it.each([
    'profiles', 'subscriptions', 'payments', 'enquiries', 'listing_events', 'rate_limits',
    'email_outbox', 'webhook_events', 'trial_claims', 'subscription_secrets',
  ])('does not allow anonymous reads from %s', async (table) => {
    const { data, error } = await anon.from(table).select('*').limit(1);
    expect(error || (data ?? []).length === 0).toBeTruthy();
  });
});

describe('Public data', () => {
  it('allows anonymous reads of active locations and active plans', async () => {
    const [locations, plans] = await Promise.all([
      anon.from('locations').select('id').eq('is_active', true).limit(1),
      anon.from('plans').select('id').eq('is_active', true).limit(1),
    ]);
    expect(locations.error).toBeNull();
    expect(locations.data?.length).toBeGreaterThan(0);
    expect(plans.error).toBeNull();
    expect(plans.data?.length).toBeGreaterThan(0);
  });

  it('allows anonymous reads of current legal documents and categories', async () => {
    const [legal, categories] = await Promise.all([
      anon.from('legal_documents').select('id').eq('is_current', true).limit(1),
      anon.from('categories').select('id').limit(1),
    ]);
    expect(legal.error).toBeNull();
    expect(legal.data?.length).toBeGreaterThan(0);
    expect(categories.error).toBeNull();
    expect(categories.data?.length).toBeGreaterThan(0);
  });

  it('allows anonymous reads of published posts', async () => {
    const slug = uniqueSlug('wp2-public-post');
    const { data: post, error: insertError } = await admin.from('posts').insert({
      type: 'blog', title: 'WP2 public test post', slug, body: 'Public post fixture', status: 'published', published_at: new Date().toISOString(),
    }).select('id').single();
    if (insertError || !post) throw new Error(`Could not seed public post: ${insertError?.message}`);
    createdPosts.push(post.id);
    const { data, error } = await anon.from('posts').select('id').eq('id', post.id).single();
    expect(error).toBeNull();
    expect(data?.id).toBe(post.id);
  });

  it('allows anonymous calls to public_site_settings() and early_bird_available()', async () => {
    const [settings, earlyBird] = await Promise.all([
      anon.rpc('public_site_settings'),
      anon.rpc('early_bird_available'),
    ]);
    expect(settings.error).toBeNull();
    expect(settings.data).toBeTruthy();
    expect(earlyBird.error).toBeNull();
    expect(typeof earlyBird.data).toBe('boolean');
  });

  it('shows a listing only when approved, unpaused and backed by active provider access', async () => {
    const provider = await createProvider({ plan: 'featured' });
    const live = await createListing(provider, { status: 'approved' });
    const visible = await anon.from('listings').select('id').eq('id', live.id).maybeSingle();
    expect(visible.error).toBeNull();
    expect(visible.data?.id).toBe(live.id);

    const pending = await createListing(provider, { status: 'pending' });
    const hiddenByStatus = await anon.from('listings').select('id').eq('id', pending.id).maybeSingle();
    expect(hiddenByStatus.error).toBeNull();
    expect(hiddenByStatus.data).toBeNull();

    const paused = await createListing(provider, { status: 'approved', isPaused: true });
    const hiddenByPause = await anon.from('listings').select('id').eq('id', paused.id).maybeSingle();
    expect(hiddenByPause.error).toBeNull();
    expect(hiddenByPause.data).toBeNull();

    const expiredProvider = await createProvider({ plan: 'listed', subscriptionStatus: 'trialing', trialEndsAt: past(1) });
    const expiredListing = await createListing(expiredProvider, { status: 'approved' });
    const hiddenByExpiredTrial = await anon.from('listings').select('id').eq('id', expiredListing.id).maybeSingle();
    expect(hiddenByExpiredTrial.error).toBeNull();
    expect(hiddenByExpiredTrial.data).toBeNull();
  });
});

describe('Provider rules', () => {
  it('does not let a provider set protected listing columns or move provider_id', async () => {
    const provider = await createProvider({ plan: 'featured' });
    const other = await createProvider({ plan: 'featured' });
    const listing = await createListing(provider);

    const statusAttempt = await provider.client.from('listings').update({ status: 'approved' }).eq('id', listing.id);
    expect(statusAttempt.error).toBeTruthy();
    const insertApproved = await provider.client.from('listings').insert({
      provider_id: provider.user.id, location_id: locationId, title: 'Forged approved listing',
      slug: uniqueSlug('forged-approved'), status: 'approved',
    });
    expect(insertApproved.error).toBeTruthy();

    const protectedAttempt = await provider.client.from('listings').update({
      is_featured: true, rank: 999, rejection_reason: 'forged', provider_id: other.user.id,
    }).eq('id', listing.id);
    expect(protectedAttempt.error).toBeNull();
    const { data } = await admin.from('listings').select('provider_id, is_featured, rank, rejection_reason').eq('id', listing.id).single();
    expect(data?.provider_id).toBe(provider.user.id);
    expect(data?.is_featured).toBe(false);
    expect(data?.rank).toBe(0);
    expect(data?.rejection_reason).toBeNull();
  });

  it('locks an approved listing slug while allowing the provider pause switch', async () => {
    const provider = await createProvider({ plan: 'featured' });
    const listing = await createListing(provider, { status: 'approved' });
    const slugAttempt = await provider.client.from('listings').update({ slug: uniqueSlug('attempted-slug') }).eq('id', listing.id);
    expect(slugAttempt.error).toBeTruthy();
    const pauseAttempt = await provider.client.from('listings').update({ is_paused: true }).eq('id', listing.id);
    expect(pauseAttempt.error).toBeNull();
    const { data } = await admin.from('listings').select('slug,is_paused,status').eq('id', listing.id).single();
    expect(data?.slug).not.toContain('attempted-slug');
    expect(data?.is_paused).toBe(true);
    expect(data?.status).toBe('approved');
  });

  it('blocks listing creation and photo upload when the provider has no active trial or subscription', async () => {
    const provider = await createProvider();
    const listingInsert = await provider.client.from('listings').insert({
      provider_id: provider.user.id, location_id: locationId, title: 'No access listing', slug: uniqueSlug('no-access'),
    });
    expect(listingInsert.error).toBeTruthy();
    // Seed an owned listing as the service role so the Storage check isolates the
    // missing subscription rather than merely rejecting a nonexistent listing.
    const listing = await createListing(provider);

    const upload = await provider.client.storage.from('listing-images').upload(
      `${provider.user.id}/${listing.id}/no-plan.png`, png,
      { contentType: 'image/png' },
    );
    expect(upload.error).toBeTruthy();
  });

  it('enforces Listed plan listing limit of two', async () => {
    const provider = await createProvider({ plan: 'listed' });
    for (let i = 0; i < 2; i += 1) {
      const { error } = await provider.client.from('listings').insert({
        provider_id: provider.user.id, location_id: locationId, title: `Listed ${i}`, slug: uniqueSlug('listed-limit'),
      });
      expect(error).toBeNull();
    }
    const overflow = await provider.client.from('listings').insert({
      provider_id: provider.user.id, location_id: locationId, title: 'Listed overflow', slug: uniqueSlug('listed-overflow'),
    });
    expect(overflow.error).toBeTruthy();
  });

  it('enforces Featured plan listing limit of ten', async () => {
    const provider = await createProvider({ plan: 'featured' });
    for (let i = 0; i < 10; i += 1) {
      const { error } = await provider.client.from('listings').insert({
        provider_id: provider.user.id, location_id: locationId, title: `Featured ${i}`, slug: uniqueSlug('featured-limit'),
      });
      expect(error).toBeNull();
    }
    const overflow = await provider.client.from('listings').insert({
      provider_id: provider.user.id, location_id: locationId, title: 'Featured overflow', slug: uniqueSlug('featured-overflow'),
    });
    expect(overflow.error).toBeTruthy();
  });

  it('enforces Listed plan photo limit of eight at the Storage upload boundary', async () => {
    const provider = await createProvider({ plan: 'listed' });
    const listing = await createListing(provider);
    for (let i = 0; i < 8; i += 1) {
      const result = await uploadListingImage(provider, listing.id, `listed-${i}.png`);
      expect(result.error).toBeNull();
    }
    const overflow = await uploadListingImage(provider, listing.id, 'listed-overflow.png');
    expect(overflow.error).toBeTruthy();
  });

  it('enforces Featured plan photo limit of twenty-five at the Storage upload boundary', async () => {
    const provider = await createProvider({ plan: 'featured' });
    const listing = await createListing(provider);
    for (let i = 0; i < 25; i += 1) {
      const result = await uploadListingImage(provider, listing.id, `featured-${i}.png`);
      expect(result.error).toBeNull();
    }
    const overflow = await uploadListingImage(provider, listing.id, 'featured-overflow.png');
    expect(overflow.error).toBeTruthy();
  });

  it('enforces Listed and Featured photo limits on listing_images metadata rows too', async () => {
    const listed = await createProvider({ plan: 'listed' });
    const listedListing = await createListing(listed);
    for (let i = 0; i < 8; i += 1) {
      const { error } = await listed.client.from('listing_images').insert({
        listing_id: listedListing.id, storage_path: `metadata/${listedListing.id}/listed-${i}.png`, url: `https://example.test/listed-${i}.png`,
      });
      expect(error).toBeNull();
    }
    const listedOverflow = await listed.client.from('listing_images').insert({
      listing_id: listedListing.id, storage_path: `metadata/${listedListing.id}/listed-overflow.png`, url: 'https://example.test/listed-overflow.png',
    });
    expect(listedOverflow.error).toBeTruthy();

    const featured = await createProvider({ plan: 'featured' });
    const featuredListing = await createListing(featured);
    for (let i = 0; i < 25; i += 1) {
      const { error } = await featured.client.from('listing_images').insert({
        listing_id: featuredListing.id, storage_path: `metadata/${featuredListing.id}/featured-${i}.png`, url: `https://example.test/featured-${i}.png`,
      });
      expect(error).toBeNull();
    }
    const featuredOverflow = await featured.client.from('listing_images').insert({
      listing_id: featuredListing.id, storage_path: `metadata/${featuredListing.id}/featured-overflow.png`, url: 'https://example.test/featured-overflow.png',
    });
    expect(featuredOverflow.error).toBeTruthy();
  });

  it('rejects direct image uploads into a listing folder owned by another provider', async () => {
    const owner = await createProvider({ plan: 'featured' });
    const attacker = await createProvider({ plan: 'featured' });
    const listing = await createListing(owner);
    const result = await attacker.client.storage.from('listing-images').upload(
      `${attacker.user.id}/${listing.id}/forged.png`, png, { contentType: 'image/png' },
    );
    expect(result.error).toBeTruthy();
  });

  it('prevents providers from reading, updating or deleting another provider records and file listings', async () => {
    const owner = await createProvider({ plan: 'featured' });
    const other = await createProvider({ plan: 'featured' });
    const listing = await createListing(owner);
    const photoPath = `${owner.user.id}/${listing.id}/private-test.png`;
    const uploadedPhoto = await owner.client.storage.from('listing-images').upload(photoPath, png, { contentType: 'image/png' });
    if (uploadedPhoto.error) throw new Error(`Could not upload owner photo fixture: ${uploadedPhoto.error.message}`);
    createdStorage.push({ bucket: 'listing-images', path: photoPath });
    const { error: photoRowError } = await admin.from('listing_images').insert({ listing_id: listing.id, storage_path: photoPath, url: 'https://example.test/private-test.png' });
    if (photoRowError) throw new Error(`Could not insert photo fixture: ${photoRowError.message}`);
    const { error: logoError } = await owner.client.storage.from('provider-logos').upload(`${owner.user.id}/logo.png`, png, { contentType: 'image/png' });
    if (logoError) throw new Error(`Could not upload logo fixture: ${logoError.message}`);
    createdStorage.push({ bucket: 'provider-logos', path: `${owner.user.id}/logo.png` });

    // The draft listing and its assets are private to the owner. Use a separate
    // approved listing for the enquiry because live listings are public by design.
    const liveListing = await createListing(owner, { status: 'approved' });
    const enquiry = await createTestEnquiry(liveListing.id, owner.user.id);
    expect(enquiry.error).toBeNull();
    const enquiryId = (await admin.from('enquiries').select('id').eq('listing_id', liveListing.id).single()).data?.id;

    await expectNoRows(other.client, 'listings', 'id', listing.id);
    await expectNoRows(other.client, 'listing_images', 'listing_id', listing.id);
    if (enquiryId) await expectNoRows(other.client, 'enquiries', 'id', enquiryId);

    const updateListing = await other.client.from('listings').update({ title: 'Hijacked' }).eq('id', listing.id).select('id');
    expect(updateListing.error).toBeNull();
    expect(updateListing.data ?? []).toHaveLength(0);
    const deleteListing = await other.client.from('listings').delete().eq('id', listing.id).select('id');
    expect(deleteListing.error).toBeNull();
    expect(deleteListing.data ?? []).toHaveLength(0);

    const updatePhoto = await other.client.from('listing_images').update({ alt: 'Hijacked' }).eq('listing_id', listing.id).select('id');
    expect(updatePhoto.data ?? []).toHaveLength(0);
    const deletePhoto = await other.client.from('listing_images').delete().eq('listing_id', listing.id).select('id');
    expect(deletePhoto.data ?? []).toHaveLength(0);
    const otherPhotoList = await other.client.storage.from('listing-images').list(`${owner.user.id}/${listing.id}`);
    expect(otherPhotoList.data ?? []).toHaveLength(0);
    const otherLogoList = await other.client.storage.from('provider-logos').list(owner.user.id);
    expect(otherLogoList.data ?? []).toHaveLength(0);
    const removePhoto = await other.client.storage.from('listing-images').remove([photoPath]);
    expect(removePhoto.error).toBeTruthy();
    const movePhoto = await other.client.storage.from('listing-images').move(photoPath, `${other.user.id}/00000000-0000-4000-8000-000000000002/stolen.png`);
    expect(movePhoto.error).toBeTruthy();
    const removeLogo = await other.client.storage.from('provider-logos').remove([`${owner.user.id}/logo.png`]);
    expect(removeLogo.error).toBeTruthy();
    const moveLogo = await other.client.storage.from('provider-logos').move(`${owner.user.id}/logo.png`, `${other.user.id}/stolen.png`);
    expect(moveLogo.error).toBeTruthy();

    if (enquiryId) {
      const updateEnquiry = await other.client.from('enquiries').update({ status: 'closed' }).eq('id', enquiryId).select('id');
      expect(updateEnquiry.data ?? []).toHaveLength(0);
      const deleteEnquiry = await other.client.from('enquiries').delete().eq('id', enquiryId).select('id');
      expect(deleteEnquiry.data ?? []).toHaveLength(0);
    }
  });
});

describe('Trial and billing', () => {
  it('allows start_free_trial once and rejects a second claim', async () => {
    const provider = await createProvider();
    const first = await provider.client.rpc('start_free_trial', { p_plan_slug: 'listed' });
    expect(first.error).toBeNull();
    const second = await provider.client.rpc('start_free_trial', { p_plan_slug: 'listed' });
    expect(second.error).toBeTruthy();
  });

  it('rejects a second account with the same phone number', async () => {
    const phone = uniquePhone();
    const first = await createProvider({ phone });
    const firstTrial = await first.client.rpc('start_free_trial', { p_plan_slug: 'listed' });
    expect(firstTrial.error).toBeNull();
    const second = await createProvider({ phone });
    const { data: secondProfile } = await admin.from('profiles').select('phone').eq('id', second.user.id).single();
    expect(secondProfile?.phone).toBeNull();
    const secondTrial = await second.client.rpc('start_free_trial', { p_plan_slug: 'listed' });
    expect(secondTrial.error).toBeTruthy();
  });

  it('rejects a plus-tag email alias of an email that already claimed a trial', async () => {
    const base = `alias-${suffix}@hotelnearby.test`;
    const first = await createProvider({ email: base.replace('@', '+first@') });
    const firstTrial = await first.client.rpc('start_free_trial', { p_plan_slug: 'listed' });
    expect(firstTrial.error).toBeNull();
    const second = await createProvider({ email: base.replace('@', '+second@') });
    const secondTrial = await second.client.rpc('start_free_trial', { p_plan_slug: 'listed' });
    expect(secondTrial.error).toBeTruthy();
  });

  it('rejects a trial when the profile has no phone number', async () => {
    const provider = await createProvider({ phone: null });
    const trial = await provider.client.rpc('start_free_trial', { p_plan_slug: 'listed' });
    expect(trial.error).toBeTruthy();
  });

  it('rejects a trial when terms were not accepted', async () => {
    const provider = await createProvider({ termsAccepted: false });
    const trial = await provider.client.rpc('start_free_trial', { p_plan_slug: 'listed' });
    expect(trial.error).toBeTruthy();
  });

  it('syncs listing rank and featured flag when the subscription plan changes', async () => {
    const provider = await createProvider({ plan: 'listed' });
    const listing = await createListing(provider);
    const { data: subscription } = await admin.from('subscriptions').select('id').eq('provider_id', provider.user.id).single();
    expect(subscription?.id).toBeTruthy();
    const { error } = await admin.from('subscriptions').update({ plan_id: featuredPlanId }).eq('id', subscription!.id);
    expect(error).toBeNull();
    const { data: updatedListing } = await admin.from('listings').select('rank, is_featured').eq('id', listing.id).single();
    expect(updatedListing?.rank).toBe(1);
    expect(updatedListing?.is_featured).toBe(true);
  });

  it('expires lapsed trials and paid subscriptions while preserving the five-day past_due grace', async () => {
    const expiredTrial = await createProvider({ plan: 'listed', subscriptionStatus: 'trialing', trialEndsAt: past(1) });
    const expiredPaid = await createProvider({ plan: 'listed', subscriptionStatus: 'active', currentPeriodEnd: past(1) });
    const grace = await createProvider({ plan: 'listed', subscriptionStatus: 'past_due', currentPeriodEnd: past(3) });
    const pastGrace = await createProvider({ plan: 'listed', subscriptionStatus: 'past_due', currentPeriodEnd: past(6) });
    const { error } = await admin.rpc('expire_subscriptions');
    expect(error).toBeNull();
    const ids = [expiredTrial, expiredPaid, grace, pastGrace];
    const statuses = await Promise.all(ids.map(async (provider) => {
      const { data } = await admin.from('subscriptions').select('status').eq('provider_id', provider.user.id).single();
      return data?.status;
    }));
    expect(statuses).toEqual(['expired', 'expired', 'past_due', 'expired']);
  });

  it('sets early-bird expiry exactly one year after first_paid_at and not before payment', async () => {
    const provider = await createProvider({ plan: 'listed' });
    const { data: subscription } = await admin.from('subscriptions').select('id, early_bird_ends_at').eq('provider_id', provider.user.id).single();
    expect(subscription?.early_bird_ends_at).toBeNull();
    const { error: markEarlyBirdError } = await admin.from('subscriptions').update({ is_early_bird: true }).eq('id', subscription!.id);
    expect(markEarlyBirdError).toBeNull();
    const { data: unpaidEarlyBird } = await admin.from('subscriptions').select('early_bird_ends_at').eq('id', subscription!.id).single();
    expect(unpaidEarlyBird?.early_bird_ends_at).toBeNull();
    const firstPaidAt = '2026-01-15T12:00:00.000Z';
    const { error } = await admin.from('subscriptions').update({ first_paid_at: firstPaidAt }).eq('id', subscription!.id);
    expect(error).toBeNull();
    const { data: updated } = await admin.from('subscriptions').select('early_bird_ends_at').eq('id', subscription!.id).single();
    expect(new Date(updated!.early_bird_ends_at!).toISOString()).toBe('2027-01-15T12:00:00.000Z');
  });
});

describe('Enquiries', () => {
  it('accepts an anonymous enquiry for a live listing but does not let the visitor read it back', async () => {
    const provider = await createProvider({ plan: 'featured' });
    const listing = await createListing(provider, { status: 'approved' });
    const result = await createTestEnquiry(listing.id, provider.user.id);
    expect(result.error).toBeNull();
    const readBack = await anon.from('enquiries').select('*').eq('listing_id', listing.id);
    expect(readBack.error || (readBack.data ?? []).length === 0).toBeTruthy();
  });

  it('rejects enquiries for draft and paused listings', async () => {
    const provider = await createProvider({ plan: 'featured' });
    const draft = await createListing(provider, { status: 'draft' });
    const paused = await createListing(provider, { status: 'approved', isPaused: true });
    const draftResult = await createTestEnquiry(draft.id, provider.user.id);
    const pausedResult = await createTestEnquiry(paused.id, provider.user.id);
    expect(draftResult.error).toBeTruthy();
    expect(pausedResult.error).toBeTruthy();
  });

  it('overwrites a forged provider_id with the listing owner and requires consent', async () => {
    const owner = await createProvider({ plan: 'featured' });
    const forgedProvider = await createProvider({ plan: 'featured' });
    const listing = await createListing(owner, { status: 'approved' });
    const forged = await createTestEnquiry(listing.id, forgedProvider.user.id);
    expect(forged.error).toBeNull();
    const { data: stored } = await admin.from('enquiries').select('provider_id').eq('listing_id', listing.id).single();
    expect(stored?.provider_id).toBe(owner.user.id);
    const noConsent = await createTestEnquiry(listing.id, owner.user.id, false);
    expect(noConsent.error).toBeTruthy();
  });

  it('queues one new_enquiry outbox row for the correct provider', async () => {
    const provider = await createProvider({ plan: 'featured' });
    const listing = await createListing(provider, { status: 'approved' });
    const result = await createTestEnquiry(listing.id, provider.user.id);
    expect(result.error).toBeNull();
    const { data: outbox, error } = await admin.from('email_outbox').select('id, template, payload')
      .eq('to_email', provider.email).eq('template', 'new_enquiry');
    expect(error).toBeNull();
    expect(outbox).toHaveLength(1);
    expect((outbox?.[0].payload as Record<string, unknown>).listing_id).toBe(listing.id);
  });
});

describe('Migration 008 functions and grants', () => {
  it('rate_limit_hit allows up to the configured maximum, then blocks, and resets across windows', async () => {
    const key = `wp2-rate:${suffix}`;
    const hits = await Promise.all([
      admin.rpc('rate_limit_hit', { p_key: key, p_window_seconds: 60, p_max: 2 }),
      admin.rpc('rate_limit_hit', { p_key: key, p_window_seconds: 60, p_max: 2 }),
      admin.rpc('rate_limit_hit', { p_key: key, p_window_seconds: 60, p_max: 2 }),
    ]);
    expect(hits.map((hit) => hit.data)).toEqual([true, true, false]);
    const shortKey = `${key}:short`;
    const firstShort = await admin.rpc('rate_limit_hit', { p_key: shortKey, p_window_seconds: 1, p_max: 1 });
    const blockedShort = await admin.rpc('rate_limit_hit', { p_key: shortKey, p_window_seconds: 1, p_max: 1 });
    expect(firstShort.data).toBe(true);
    expect(blockedShort.data).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 1_100));
    const nextWindow = await admin.rpc('rate_limit_hit', { p_key: shortKey, p_window_seconds: 1, p_max: 1 });
    expect(nextWindow.data).toBe(true);
  });

  it('allows rate_limit_hit only to the service role', async () => {
    const anonymous = await anon.rpc('rate_limit_hit', { p_key: `anon:${suffix}`, p_window_seconds: 60, p_max: 1 });
    const authenticated = await adminFixture.client.rpc('rate_limit_hit', { p_key: `user:${suffix}`, p_window_seconds: 60, p_max: 1 });
    expect(anonymous.error).toBeTruthy();
    expect(authenticated.error).toBeTruthy();
  });

  it('blocks Listed analytics, returns Featured analytics only for own listings, and permits admin totals', async () => {
    const listed = await createProvider({ plan: 'listed' });
    const featured = await createProvider({ plan: 'featured' });
    const anotherFeatured = await createProvider({ plan: 'featured' });
    const featuredListing = await createListing(featured);
    const otherListing = await createListing(anotherFeatured);
    await admin.from('listing_events').insert([
      { listing_id: featuredListing.id, event_type: 'view', visitor_key: `a-${suffix}` },
      { listing_id: otherListing.id, event_type: 'view', visitor_key: `b-${suffix}` },
    ]);
    const listedCounts = await listed.client.rpc('provider_event_counts', { p_days: 30 });
    expect(listedCounts.error).toBeTruthy();
    const featuredCounts = await featured.client.rpc('provider_event_counts', { p_days: 30 });
    expect(featuredCounts.error).toBeNull();
    expect((featuredCounts.data ?? []).every((row: { listing_id: string }) => row.listing_id === featuredListing.id)).toBe(true);
    const adminCounts = await adminFixture.client.rpc('provider_event_counts', { p_days: 30 });
    expect(adminCounts.error).toBeNull();
    expect((adminCounts.data ?? []).some((row: { listing_id: string }) => row.listing_id === otherListing.id)).toBe(true);
  });

  it('allows prune_rate_limits and expire_subscriptions only to the service role', async () => {
    const servicePrune = await admin.rpc('prune_rate_limits');
    const serviceExpire = await admin.rpc('expire_subscriptions');
    expect(servicePrune.error).toBeNull();
    expect(serviceExpire.error).toBeNull();
    const anonymousPrune = await anon.rpc('prune_rate_limits');
    const authenticatedPrune = await adminFixture.client.rpc('prune_rate_limits');
    const anonymousExpire = await anon.rpc('expire_subscriptions');
    const authenticatedExpire = await adminFixture.client.rpc('expire_subscriptions');
    expect(anonymousPrune.error).toBeTruthy();
    expect(authenticatedPrune.error).toBeTruthy();
    expect(anonymousExpire.error).toBeTruthy();
    expect(authenticatedExpire.error).toBeTruthy();
  });
});
