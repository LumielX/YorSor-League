// DB rows (snake_case, from Supabase) → @yorsor/core types. Pure; unit-tested.
import type { DivisionId, Group, KnockoutRound, Match, MatchKind, MatchStatus, PointsRule, Stage, Team } from '@yorsor/core';

export interface TeamRow { id: string; name: string; color: string; logo_path: string; group_id: string | null; eliminated_override: boolean | null }
export interface GroupRow { id: string; name: string; qualifiers: number; tiebreak_order: string[] | null }
export interface RuleRow { win: number; draw: number | null; loss: number }
export interface MatchRow {
  id: string; division_id: string; number: number; kickoff_at: string | null;
  home_team_id: string | null; away_team_id: string | null; home_score: number | null; away_score: number | null;
  status: string; kind: string; forfeit_team_id: string | null; stage: string; round: string | null; slot: number | null;
  home_penalties: number | null; away_penalties: number | null; home_label: string | null; away_label: string | null;
}

export function logoUrl(supabaseUrl: string, path: string): string {
  return `${supabaseUrl}/storage/v1/object/public/team-logos/${path.split('/').map(encodeURIComponent).join('/')}`;
}

export function toTeam(r: TeamRow, supabaseUrl: string): Team {
  return { id: r.id, name: r.name, color: r.color, logoUrl: logoUrl(supabaseUrl, r.logo_path), groupId: r.group_id, eliminatedOverride: r.eliminated_override };
}

export function toGroup(r: GroupRow): Group {
  return { id: r.id, name: r.name, qualifiers: r.qualifiers, tiebreakOrder: r.tiebreak_order };
}

export function toRule(r: RuleRow): PointsRule {
  return { win: r.win, draw: r.draw, loss: r.loss };
}

export function toMatch(r: MatchRow): Match {
  return {
    id: r.id,
    divisionId: r.division_id as DivisionId,
    number: r.number,
    kickoffAt: r.kickoff_at,
    homeTeamId: r.home_team_id,
    awayTeamId: r.away_team_id,
    homeScore: r.home_score,
    awayScore: r.away_score,
    status: r.status as MatchStatus,
    kind: r.kind as MatchKind,
    forfeitTeamId: r.forfeit_team_id,
    stage: r.stage as Stage,
    round: r.round as KnockoutRound | null,
    slot: r.slot,
    homePenalties: r.home_penalties,
    awayPenalties: r.away_penalties,
    homeLabel: r.home_label,
    awayLabel: r.away_label,
  };
}
