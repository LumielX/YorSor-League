// Re-creates the synthetic sample league (wipes previous sample data first). Safe to run repeatedly.
import { createClient } from '@supabase/supabase-js';
import { dbClient } from './client.mjs';
import { buildSample, logoSvg } from './sample-data.mjs';
import { wipeSample } from './wipe-sample.mjs';

await wipeSample();

const now = new Date();
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(now);
const { groups, teams, brackets, matches } = buildSample(today, now.toISOString());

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
  for (const g of groups) {
    await db.query(`insert into public.groups (id, season_id, division_id, name, qualifiers, sort, is_sample)
      values ($1, $2, $3, $4, $5, $6, true)`, [g.id, season, g.division_id, g.name, g.qualifiers, g.sort]);
  }
  for (const t of teams) {
    await db.query(`insert into public.teams (id, season_id, division_id, group_id, name, color, logo_path, is_sample)
      values ($1, $2, $3, $4, $5, $6, $7, true)`, [t.id, season, t.division_id, t.group_id, t.name, t.color, t.logo_path]);
  }
  for (const b of brackets) {
    await db.query('insert into public.brackets (season_id, division_id, size, is_sample) values ($1, $2, $3, true)', [season, b.division_id, b.size]);
  }
  for (const m of matches) {
    await db.query(`insert into public.matches (id, season_id, division_id, number, stage, round, slot, kickoff_at, home_team_id, away_team_id,
        home_score, away_score, home_penalties, away_penalties, home_label, away_label, status, kind, forfeit_team_id, is_sample)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, true)`,
      [m.id, season, m.division_id, m.number, m.stage, m.round, m.slot, m.kickoff_at, m.home_team_id, m.away_team_id,
        m.home_score, m.away_score, m.home_penalties, m.away_penalties, m.home_label, m.away_label, m.status, m.kind, m.forfeit_team_id]);
  }
  await db.query('commit');
  console.log(`inserted ${groups.length} groups, ${teams.length} teams, ${brackets.length} brackets, ${matches.length} matches (sample)`);
} catch (e) {
  await db.query('rollback');
  throw e;
} finally {
  await db.end();
}
