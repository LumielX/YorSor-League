import pg from 'pg';

/** pg client for the Supabase session pooler, from .env.local (never logs secrets). */
export function dbClient() {
  const { SUPABASE_DB_HOST: host, SUPABASE_DB_USER: user, SUPABASE_DB_PASSWORD: password } = process.env;
  if (!host || !user || !password) {
    console.error('Missing SUPABASE_DB_HOST / SUPABASE_DB_USER / SUPABASE_DB_PASSWORD in .env.local (see .env.example)');
    process.exit(2);
  }
  return new pg.Client({ host, user, password, port: 5432, database: 'postgres', ssl: { rejectUnauthorized: false } });
}
