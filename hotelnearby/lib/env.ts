import { z } from 'zod';

/** Variables safe to expose to browser bundles. Keep secrets out of this module. */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY: z.string().optional(),
});

function parsePublicEnv(source: Record<string, string | undefined>) {
  const result = publicEnvSchema.safeParse(source);

  if (!result.success) {
    const missing = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(
      `Invalid public environment configuration. Missing or invalid variables: ${[...new Set(missing)].join(', ')}. Copy .env.example to .env.local and fill in the required values.`,
    );
  }

  return result.data;
}

// Keep these as direct process.env references so Next.js can inline public values in client bundles.
const rawPublicEnv = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY,
};

// TEMPORARY: lets `next build` succeed before the real values are added in Vercel.
// Only active during the production build phase; at runtime missing values still throw.
// A build made with these placeholders is NOT functional: add the real variables
// in Vercel, then redeploy (NEXT_PUBLIC_* values are inlined at build time).
const BUILD_PLACEHOLDERS: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://placeholder.invalid',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'placeholder-anon-key',
  NEXT_PUBLIC_SITE_URL: 'https://placeholder.invalid',
};

function withBuildPlaceholders(source: Record<string, string | undefined>) {
  if (process.env.NEXT_PHASE !== 'phase-production-build') return source;
  const filled = { ...source };
  const placeholdered: string[] = [];
  for (const [key, fallback] of Object.entries(BUILD_PLACEHOLDERS)) {
    if (!filled[key]) { filled[key] = fallback; placeholdered.push(key); }
  }
  if (placeholdered.length) {
    console.warn(`[env] Using build-time placeholders for: ${placeholdered.join(', ')}. Set them in Vercel and redeploy.`);
  }
  return filled;
}

export const publicEnv = parsePublicEnv(withBuildPlaceholders(rawPublicEnv));
