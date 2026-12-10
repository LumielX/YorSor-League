// Re-creates the synthetic sample league (wipes previous sample data first). Safe to run repeatedly.
import { createClient } from '@supabase/supabase-js';
import { dbClient } from './client.mjs';
import { buildSample, logoSvg } from './sample-data.mjs';
import { wipeSample } from './wipe-sample.mjs';

await wipeSample();

const now = new Date();
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(now);
const { teams, matches } = buildSample(today, now.toISOString());

const storage = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }).storage.from('team-logos');
for (let i = 0; i < teams.length; i += 12) {
  await Promise.all(teams.slice(i, i + 12).map(async (t) => {
    const { error } = await storage.upload(t.logo_path, new Blob([logoSvg(t.color, t.label)], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml', upsert: true });
    if (error) throw new Error(`logo ${t.logo_path}: ${error.message}`);
  }));
}
console.log(`uploaded ${teams.length} sample logos`);

const db = dbClient();
await db.connect();
try {
  await db.query('begin');
  const season = (await db.query('select id from public.seasons where is_current')).rows[0].id;
  for (const t of teams) {
    await db.query(`insert into public.teams (id, season_id, division_id, name, color, logo_path, eliminated, is_sample)
      values ($1, $2, $3, $4, $5, $6, $7, true)`, [t.id, season, t.division_id, t.name, t.color, t.logo_path, t.eliminated]);
  }
  for (const m of matches) {
    await db.query(`insert into public.matches (id, season_id, division_id, number, kickoff_at, home_team_id, away_team_id,
        home_score, away_score, status, kind, forfeit_team_id, is_sample)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true)`,
      [m.id, season, m.division_id, m.number, m.kickoff_at, m.home_team_id, m.away_team_id, m.home_score, m.away_score, m.status, m.kind, m.forfeit_team_id]);
  }
  await db.query('commit');
  console.log(`inserted ${teams.length} sample teams, ${matches.length} sample matches`);
} catch (e) {
  await db.query('rollback');
  throw e;
} finally {
  await db.end();
}
