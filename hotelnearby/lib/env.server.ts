import 'server-only';

import { z } from 'zod';

/** Server-only variables. Importing this module from a Client Component is blocked by server-only. */
export const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  IP_HASH_SALT: z.string().min(32, 'IP_HASH_SALT must contain at least 32 characters'),
  PAYSTACK_SECRET_KEY: z.string().optional(),
  PAYSTACK_WEBHOOK_SECRET: z.string().optional(),
  PAYSTACK_WEBHOOK_SECRET_PREVIOUS: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().optional(),
  AI_MONTHLY_BUDGET_CAP: z.coerce.number().positive().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  CRON_SECRET: z.string().optional(),
});

// TEMPORARY: lets `next build` succeed before the real values are added in Vercel.
// Only active during the production build phase; at runtime missing values still throw.
const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';
const source: Record<string, string | undefined> = { ...process.env };
if (isBuildPhase) {
  if (!source.SUPABASE_SERVICE_ROLE_KEY) source.SUPABASE_SERVICE_ROLE_KEY = 'build-placeholder';
  if (!source.IP_HASH_SALT || source.IP_HASH_SALT.length < 32) source.IP_HASH_SALT = 'build-placeholder-'.padEnd(32, 'x');
}

const result = serverEnvSchema.safeParse(source);

if (!result.success) {
  const missing = result.error.issues.map((issue) => issue.path.join('.'));
  throw new Error(
    `Invalid server environment configuration. Missing or invalid variables: ${[...new Set(missing)].join(', ')}. Copy .env.example to .env.local and configure the server-only values.`,
  );
}

export const serverEnv = result.data;
