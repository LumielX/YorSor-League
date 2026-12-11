import 'server-only';
import {
  DIVISIONS, SPORTS, toGroup, toMatch, toRule, toTeam,
  type DivisionId, type Group, type GroupRow, type Match, type MatchRow, type PointsRule, type Team, type TeamRow,
} from '@yorsor/core';
import { SUPABASE_URL } from './env';
import { redirect } from 'next/navigation';
import { currentAdmin } from './supabase/server';

export const MATCH_COLS = 'id, division_id, number, kickoff_at, home_team_id, away_team_id, home_score, away_score, status, kind, forfeit_team_id, stage, round, slot, home_penalties, away_penalties, home_label, away_label';

/** Every admin page calls this: the layout alone is not re-run on client-side navigation. */
export async function requireAdmin() {
  const { supabase, user, role } = await currentAdmin();
  if (!user) redirect('/login');
  if (!role) redirect('/no-access');
  return supabase;
}

export function divisionFromParam(div: unknown): DivisionId {
  return DIVISIONS.some((d) => d.id === div) ? (div as DivisionId) : 'futsal-lower';
}

export function divisionLabel(id: DivisionId): string {
  const d = DIVISIONS.find((x) => x.id === id)!;
  return `${SPORTS.find((s) => s.key === d.sport)!.label} ${d.label}`;
}

export interface DivisionData {
  season: { id: string; name: string } | null;
  divisionId: DivisionId;
  teams: Team[];
  groups: (Group & { sort: number })[];
  matches: Match[];
  rule: PointsRule;
  bracketSize: number | null;
}

/** Everything admin pages need for one division of the current season, read as the signed-in admin. */
export async function loadDivision(divisionId: DivisionId): Promise<DivisionData> {
  const supabase = await requireAdmin();
  const { data: season, error } = await supabase.from('seasons').select('id, name').eq('is_current', true).maybeSingle();
  if (error) throw new Error(error.message);
  const base: DivisionData = { season, divisionId, teams: [], groups: [], matches: [], rule: { win: 3, draw: 1, loss: 0 }, bracketSize: null };
  if (!season) return base;
  const [t, g, m, r, b] = await Promise.all([
    supabase.from('teams').select('id, name, color, logo_path, group_id, eliminated_override').eq('season_id', season.id).eq('division_id', divisionId).order('name'),
    supabase.from('groups').select('id, name, qualifiers, tiebreak_order, sort').eq('season_id', season.id).eq('division_id', divisionId).order('sort').order('name'),
    supabase.from('matches').select(MATCH_COLS).eq('season_id', season.id).eq('division_id', divisionId).order('number'),
    supabase.from('points_rules').select('win, draw, loss').eq('season_id', season.id).eq('division_id', divisionId).maybeSingle(),
    supabase.from('brackets').select('size').eq('season_id', season.id).eq('division_id', divisionId).maybeSingle(),
  ]);
  for (const res of [t, g, m, r, b]) if (res.error) throw new Error(res.error.message);
  return {
    ...base,
    teams: (t.data as TeamRow[]).map((row) => toTeam(row, SUPABASE_URL)),
    groups: (g.data as (GroupRow & { sort: number })[]).map((row) => ({ ...toGroup(row), sort: row.sort })),
    matches: (m.data as MatchRow[]).map(toMatch),
    rule: r.data ? toRule(r.data) : base.rule,
    bracketSize: (b.data as { size: number } | null)?.size ?? null,
  };
}
