// Removes every sample row (is_sample = true), its audit noise, and sample logos. Real data is untouched.
import { createClient } from '@supabase/supabase-js';
import { pathToFileURL } from 'node:url';
import { dbClient } from './client.mjs';

export async function wipeSample() {
  const db = dbClient();
  await db.connect();
  try {
    await db.query('begin');
    const m = await db.query('delete from public.matches where is_sample');
    const t = await db.query('delete from public.teams where is_sample');
    const b = await db.query('delete from public.brackets where is_sample');
    const g = await db.query('delete from public.groups where is_sample');
    await db.query(`delete from public.audit_log
      where actor_email = 'system' and table_name in ('teams', 'matches', 'groups', 'brackets')
        and (new_data ->> 'is_sample' = 'true' or old_data ->> 'is_sample' = 'true')`); // only script-made noise, never a user's action
    await db.query('commit');
    console.log(`removed ${m.rowCount} sample matches, ${t.rowCount} sample teams, ${g.rowCount} sample groups, ${b.rowCount} sample brackets`);
  } catch (e) {
    await db.query('rollback');
    throw e;
  } finally {
    await db.end();
  }

  const storage = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }).storage.from('team-logos');
  let removed = 0;
  for (;;) {
    const { data, error } = await storage.list('sample', { limit: 1000 });
    if (error) throw error;
    const files = (data ?? []).filter((f) => f.id).map((f) => `sample/${f.name}`);
    if (!files.length) break;
    const { error: rmError } = await storage.remove(files);
    if (rmError) throw rmError;
    removed += files.length;
  }
  console.log(`removed ${removed} sample logos`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await wipeSample();
