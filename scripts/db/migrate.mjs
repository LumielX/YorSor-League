// Applies supabase/migrations/*.sql that have not run yet, in filename order, one transaction each.
import { readdir, readFile } from 'node:fs/promises';
import { dbClient } from './client.mjs';

const dir = new URL('../../supabase/migrations/', import.meta.url);
const db = dbClient();
await db.connect();
try {
  await db.query(`create schema if not exists private;
    create table if not exists private.schema_migrations (filename text primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await db.query('select filename from private.schema_migrations')).rows.map((r) => r.filename));
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  let applied = 0;
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = await readFile(new URL(file, dir), 'utf8');
    await db.query('begin');
    try {
      await db.query(sql);
      await db.query('insert into private.schema_migrations(filename) values ($1)', [file]);
      await db.query('commit');
      console.log(`applied ${file}`);
      applied++;
    } catch (e) {
      await db.query('rollback');
      console.error(`FAILED ${file}: ${e.message}`);
      process.exitCode = 1;
      break;
    }
  }
  if (!applied && !process.exitCode) console.log('up to date');
} finally {
  await db.end();
}
