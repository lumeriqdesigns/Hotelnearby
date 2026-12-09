import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('.next/static');
const secretValues = [
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  process.env.PAYSTACK_SECRET_KEY,
  process.env.PAYSTACK_WEBHOOK_SECRET,
  process.env.OPENAI_API_KEY,
  process.env.RESEND_API_KEY,
  process.env.CRON_SECRET,
  process.env.IP_HASH_SALT,
  process.env.PAYSTACK_WEBHOOK_SECRET_PREVIOUS,
  process.env.SENTRY_AUTH_TOKEN,
  process.env.DATABASE_URL,
  process.env.SUPABASE_DB_URL,
].filter((value) => typeof value === 'string' && value.length >= 8);
const forbiddenPrefixes = [/sk_live_[A-Za-z0-9]+/g, /sk_test_[A-Za-z0-9]+/g, /\bsk-[A-Za-z0-9_-]{20,}\b/g, /whsec_[A-Za-z0-9_-]+/g, /\bre_[A-Za-z0-9_-]{20,}\b/g];
const files = [];
async function walk(dir) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); }
  catch { throw new Error('Browser build output .next/static is missing. Run npm run build first.'); }
  for (const entry of entries) {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(target);
    else if (/\.(?:js|mjs|css|json|map)$/i.test(entry.name)) files.push(target);
  }
}
await walk(root);
const leaks = [];
for (const file of files) {
  const content = await readFile(file, 'utf8');
  if (secretValues.some((secret) => content.includes(secret)) || forbiddenPrefixes.some((pattern) => pattern.test(content))) leaks.push(path.relative(process.cwd(), file));
  forbiddenPrefixes.forEach((pattern) => { pattern.lastIndex = 0; });
}
if (leaks.length) {
  process.stderr.write(`Potential server secret found in browser assets: ${[...new Set(leaks)].join(', ')}\n`);
  process.exit(1);
}
process.stdout.write(`Client secret scan passed (${files.length} browser assets checked).\n`);
