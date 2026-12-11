// Server-side reads for the public site. Each view is cached per data version: a change in the
// database bumps `division_versions`, which changes the cache key, so readers never see stale data
// for longer than the version poll (~5 s) while the database is read once per change (spec §11).
import { createClient } from '@supabase/supabase-js';
import {
  DIVISIONS, SPORTS, buildBracket, computeGroupTables, groupFixtures, homeSections, showDrawColumn,
  type BracketSize, type DivisionId, type GroupTable, type Match, type PointsRule, type Team,
} from '@yorsor/core';
import { cacheLife } from 'next/cache';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './env';
import { toGroup, toMatch, toRule, toTeam, type GroupRow, type MatchRow, type RuleRow, type TeamRow } from './map';

const MATCH_COLS = 'id, division_id, number, kickoff_at, home_team_id, away_team_id, home_score, away_score, status, kind, forfeit_team_id, stage, round, slot, home_penalties, away_penalties, home_label, away_label';
const TEAM_COLS = 'id, name, color, logo_path, group_id, eliminated_override, division_id';

function db() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

function must<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(`โหลดข้อมูลไม่สำเร็จ: ${res.error.message}`);
  return res.data as T;
}

export interface Versions { season: { id: string; name: string } | null; versions: Partial<Record<DivisionId, number>> }

/** Current season and each division's data version. Cached very briefly; this is what readers poll. */
export async function getVersions(): Promise<Versions> {
  'use cache';
  cacheLife({ stale: 5, revalidate: 5, expire: 10 }); // idle >10 s → next read waits for fresh data (lone pollers never lag a cycle)
  const client = db();
  const season = must<{ id: string; name: string } | null>(await client.from('seasons').select('id, name').eq('is_current', true).maybeSingle());
  if (!season) return { season: null, versions: {} };
  const rows = must<{ division_id: string; version: number }[]>(await client.from('division_versions').select('division_id, version').eq('season_id', season.id));
  return { season, versions: Object.fromEntries(rows.map((r) => [r.division_id, Number(r.version)])) };
}

/** Uncached: the database's current version of one division (used only when a client reports a newer one). */
export async function getVersionNow(id: DivisionId): Promise<number> {
  const client = db();
  const season = must<{ id: string } | null>(await client.from('seasons').select('id').eq('is_current', true).maybeSingle());
  if (!season) return 0;
  const row = must<{ version: number } | null>(await client.from('division_versions').select('version').eq('season_id', season.id).eq('division_id', id).maybeSingle());
  return Number(row?.version ?? 0);
}

export interface DivisionView {
  divisionId: DivisionId;
  sportLabel: string;
  divisionLabel: string;
  season: string | null;
  version: number;
  /** when this version was first computed (≈ time of the last change) */
  updatedAt: string;
  rule: PointsRule;
  showPlayed: boolean;
  showDraw: boolean;
  teams: Record<string, Team>;
  /** team id → name of its group, for match meta lines */
  teamGroup: Record<string, string>;
  tables: GroupTable[];
  ungrouped: Team[];
  fixtures: ReturnType<typeof groupFixtures>;
  bracket: ReturnType<typeof buildBracket> | null;
}

const labelsOf = (id: DivisionId) => {
  const d = DIVISIONS.find((x) => x.id === id)!;
  return { sportLabel: SPORTS.find((s) => s.key === d.sport)!.label, divisionLabel: d.label };
};

/** Everything a division page needs, computed once per (division, version). */
export async function getDivisionView(id: DivisionId, version: number): Promise<DivisionView> {
  'use cache';
  cacheLife({ stale: 30, revalidate: 3600, expire: 86400 });
  const { season } = await getVersions();
  const empty: DivisionView = {
    divisionId: id, ...labelsOf(id), season: season?.name ?? null, version, updatedAt: new Date().toISOString(), rule: { win: 3, draw: 1, loss: 0 },
    showPlayed: true, showDraw: true, teams: {}, teamGroup: {}, tables: [], ungrouped: [],
    fixtures: groupFixtures([]), bracket: null,
  };
  if (!season) return empty;

  const client = db();
  const [teamsRes, groupsRes, matchesRes, ruleRes, bracketRes, settingsRes] = await Promise.all([
    client.from('teams').select(TEAM_COLS).eq('season_id', season.id).eq('division_id', id),
    client.from('groups').select('id, name, qualifiers, tiebreak_order, sort').eq('season_id', season.id).eq('division_id', id).order('sort').order('name'),
    client.from('matches').select(MATCH_COLS).eq('season_id', season.id).eq('division_id', id),
    client.from('points_rules').select('win, draw, loss').eq('season_id', season.id).eq('division_id', id).maybeSingle(),
    client.from('brackets').select('size').eq('season_id', season.id).eq('division_id', id).maybeSingle(),
    client.from('settings').select('show_played').maybeSingle(),
  ]);

  const teams = must<TeamRow[]>(teamsRes).map((r) => toTeam(r, SUPABASE_URL));
  const groupRows = must<GroupRow[]>(groupsRes);
  const groups = groupRows.map(toGroup);
  const matches = must<MatchRow[]>(matchesRes).map(toMatch);
  const ruleRow = must<RuleRow | null>(ruleRes);
  const rule = ruleRow ? toRule(ruleRow) : empty.rule;
  const size = must<{ size: number } | null>(bracketRes)?.size ?? null;
  const settings = must<{ show_played: boolean } | null>(settingsRes);

  const tables = computeGroupTables(groups, teams, matches, rule);
  const groupName = Object.fromEntries(groups.map((g) => [g.id, g.name]));
  return {
    ...empty,
    rule,
    showPlayed: settings?.show_played ?? true,
    showDraw: showDrawColumn(rule, tables.flatMap((t) => t.rows)),
    teams: Object.fromEntries(teams.map((t) => [t.id, t])),
    teamGroup: Object.fromEntries(teams.filter((t) => t.groupId).map((t) => [t.id, groupName[t.groupId!] ?? ''])),
    tables,
    ungrouped: teams.filter((t) => !t.groupId).sort((a, b) => a.name.localeCompare(b.name, 'th')),
    fixtures: groupFixtures(matches),
    bracket: size ? buildBracket(size as BracketSize, matches) : null,
  };
}

export interface CardMatch { match: Match; home: Team | null; away: Team | null; divisionId: DivisionId; groupName: string | null }
export interface HomeView { live: CardMatch[]; dayKey: string | null; today: CardMatch[]; latest: CardMatch[] }

/** Home page lists across every division; cached per (all versions, Bangkok day). */
export async function getHomeView(versionKey: string, todayKey: string): Promise<HomeView> {
  'use cache';
  cacheLife({ stale: 30, revalidate: 3600, expire: 86400 });
  void versionKey; // part of the cache key only
  const { season } = await getVersions();
  if (!season) return { live: [], dayKey: null, today: [], latest: [] };
  const client = db();
  const [teamsRes, matchesRes, groupsRes] = await Promise.all([
    client.from('teams').select(TEAM_COLS).eq('season_id', season.id),
    client.from('matches').select(MATCH_COLS).eq('season_id', season.id),
    client.from('groups').select('id, name').eq('season_id', season.id),
  ]);
  const teamRows = must<(TeamRow & { division_id: string })[]>(teamsRes);
  const teams = new Map(teamRows.map((r) => [r.id, toTeam(r, SUPABASE_URL)]));
  const groupName = new Map(must<{ id: string; name: string }[]>(groupsRes).map((g) => [g.id, g.name]));
  const matches = must<MatchRow[]>(matchesRes).map(toMatch);
  const card = (m: Match): CardMatch => {
    const home = m.homeTeamId ? teams.get(m.homeTeamId) ?? null : null;
    return { match: m, home, away: m.awayTeamId ? teams.get(m.awayTeamId) ?? null : null, divisionId: m.divisionId,
      groupName: m.stage === 'group' && home?.groupId ? groupName.get(home.groupId) ?? null : null };
  };
  const s = homeSections(matches, `${todayKey}T00:00:00+07:00`, 8);
  return { live: s.live.map(card), dayKey: s.dayKey, today: s.today.map(card), latest: s.latest.map(card) };
}

export function versionKeyOf(v: Versions): string {
  return DIVISIONS.map((d) => v.versions[d.id] ?? 0).join('.');
}
