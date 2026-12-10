// Runs supabase/tests/*.test.sql, each inside BEGIN … ROLLBACK (nothing persists), and reads pgTAP output.
import { readdir, readFile } from 'node:fs/promises';
import { dbClient } from './client.mjs';

const dir = new URL('../../supabase/tests/', import.meta.url);
const only = process.argv[2];
const helpers = await readFile(new URL('_helpers.sql', dir), 'utf8');
const files = (await readdir(dir)).filter((f) => f.endsWith('.test.sql') && (!only || f.includes(only))).sort();

const db = dbClient();
await db.connect();
await db.query('create extension if not exists pgtap with schema extensions');
let failed = 0;
let passed = 0;
try {
  for (const file of files) {
    console.log(`# ${file}`);
    const sql = await readFile(new URL(file, dir), 'utf8');
    await db.query('begin');
    try {
      await db.query('set local search_path = public, extensions');
      const results = [].concat(await db.query(helpers + '\n' + sql));
      for (const r of results) {
        for (const row of r.rows ?? []) {
          for (const v of Object.values(row)) {
            if (typeof v !== 'string') continue;
            for (const line of v.split('\n')) {
              if (/^not ok/.test(line)) { failed++; console.log(line); }
              else if (/^ok/.test(line)) { passed++; console.log(line); }
              else if (/^\s*#/.test(line)) console.log(line);
            }
          }
        }
      }
    } catch (e) {
      failed++;
      console.log(`not ok - ${file} errored: ${e.message}`);
    } finally {
      await db.query('rollback');
    }
  }
} finally {
  await db.end();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
