const required = ['SUPABASE_PROJECT_REF', 'SUPABASE_PRODUCTION_PROJECT_REF'];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) throw new Error(`Refusing production migration: missing ${missing.join(', ')}.`);

const target = process.env.SUPABASE_PROJECT_REF;
const production = process.env.SUPABASE_PRODUCTION_PROJECT_REF;
if (!/^[a-z0-9]{15,30}$/i.test(production)) throw new Error('SUPABASE_PRODUCTION_PROJECT_REF does not look like a Supabase project ref.');
if (target !== production) throw new Error('SUPABASE_PROJECT_REF must exactly match SUPABASE_PRODUCTION_PROJECT_REF for this production-only command.');
const linkedPath = 'supabase/.temp/project-ref';
const { readFile } = await import('node:fs/promises');
let linked;
try { linked = (await readFile(linkedPath, 'utf8')).trim(); }
catch { throw new Error(`No Supabase project is linked. Run npx supabase link --project-ref ${production} first.`); }
if (linked !== production) throw new Error('The linked Supabase project does not match the declared production project.');
process.stdout.write(`Production target verified (${production}). No credentials or database details were printed.\n`);
