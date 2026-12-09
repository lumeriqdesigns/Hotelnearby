const required = ['SUPABASE_TEST_URL', 'SUPABASE_TEST_DB_URL', 'SUPABASE_TEST_PROJECT_REF', 'SUPABASE_PRODUCTION_PROJECT_REF'];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) throw new Error(`Refusing database migration: missing ${missing.join(', ')}.`);

const testUrl = new URL(process.env.SUPABASE_TEST_URL);
const testRef = process.env.SUPABASE_TEST_PROJECT_REF;
const productionRef = process.env.SUPABASE_PRODUCTION_PROJECT_REF;
const apiRef = testUrl.hostname.endsWith('.supabase.co') ? testUrl.hostname.split('.')[0] : testUrl.hostname === 'localhost' || testUrl.hostname === '127.0.0.1' ? 'local' : null;
if (!apiRef || apiRef !== testRef) throw new Error('Test API URL does not match SUPABASE_TEST_PROJECT_REF; refusing database migration.');
if (testRef === productionRef || testUrl.hostname.includes(productionRef)) throw new Error('Test Supabase project matches production; refusing database migration.');
if (testUrl.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(testUrl.hostname)) throw new Error('Test API URL must use HTTPS.');

const dbUrl = new URL(process.env.SUPABASE_TEST_DB_URL);
const dbHostMatch = dbUrl.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/i);
const dbUserMatch = decodeURIComponent(dbUrl.username).match(/^postgres\.([a-z0-9]+)$/i);
const dbRef = dbHostMatch?.[1] ?? dbUserMatch?.[1] ?? (dbUrl.hostname === 'localhost' || dbUrl.hostname === '127.0.0.1' ? 'local' : null);
if (!dbRef || dbRef !== testRef) throw new Error('Database connection cannot be proven to target SUPABASE_TEST_PROJECT_REF; use the direct Supabase DB host or project-scoped pooler username.');
if (dbRef === productionRef || dbUrl.hostname.includes(productionRef)) throw new Error('Database connection matches production; refusing database migration.');
process.stdout.write(`Disposable database target verified (${testRef}); connection details were not printed.\n`);
