import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const sourceFiles = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (['node_modules', '.next', '.git', 'coverage'].includes(entry.name)) continue;
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(target);
    else if (/\.(?:ts|tsx|js|jsx|mjs)$/i.test(entry.name)) sourceFiles.push(target);
  }
}
await walk(root);
const failures = [];
for (const file of sourceFiles) {
  const source = await readFile(file, 'utf8');
  const relative = path.relative(root, file);
  const isClientModule = /^['\"]use client['\"]/.test(source.trimStart());
  if ((/^components\//.test(relative) || isClientModule) && /createAdminClient|serverEnv|SUPABASE_SERVICE_ROLE_KEY|PAYSTACK_SECRET_KEY|PAYSTACK_WEBHOOK_SECRET|OPENAI_API_KEY|RESEND_API_KEY|CRON_SECRET|IP_HASH_SALT|@\/lib\/supabase\/admin|@\/lib\/env\.server/.test(source)) {
    failures.push(`${relative}: privileged server API or secret referenced from client component source`);
  }
  if (!relative.endsWith('.test.ts') && source.includes('createAdminClient') && !source.includes("import 'server-only'")) {
    failures.push(`${relative}: createAdminClient consumer is missing an explicit server-only boundary`);
  }
}
if (failures.length) {
  process.stderr.write(`${failures.join('\n')}\n`);
  process.exit(1);
}
process.stdout.write(`Static security audit passed (${sourceFiles.length} source files inspected).\n`);
