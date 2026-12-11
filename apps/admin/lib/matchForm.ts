// Pure helpers behind the match form: form strings ⇄ core MatchInput ⇄ DB row. Unit-tested.
import type { BracketSize, KnockoutRound, Match, MatchContext, MatchInput, MatchStatus, PointsRule, Stage, Team } from '@yorsor/core';

export interface MatchForm {
  stage: Stage;
  round: KnockoutRound | null;
  slot: string;
  number: string;
  /** <input type="datetime-local"> value, Bangkok wall clock */
  kickoffLocal: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  isBye: boolean;
  isForfeit: boolean;
  forfeitSide: 'home' | 'away';
  status: MatchStatus;
  homeScore: string;
  awayScore: string;
  homePens: string;
  awayPens: string;
  homeLabel: string;
  awayLabel: string;
}

export const emptyForm = (number: number): MatchForm => ({
  stage: 'group', round: null, slot: '', number: String(number), kickoffLocal: '', homeTeamId: null, awayTeamId: null,
  isBye: false, isForfeit: false, forfeitSide: 'away', status: 'scheduled', homeScore: '', awayScore: '', homePens: '', awayPens: '', homeLabel: '', awayLabel: '',
});

export function bangkokLocalToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(local)) return null;
  return new Date(`${local.slice(0, 16)}:00+07:00`).toISOString();
}

export function isoToBangkokLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(Date.parse(iso) + 7 * 3_600_000);
  return d.toISOString().slice(0, 16);
}

const int = (s: string): number | null => (/^\s*\d+\s*$/.test(s) ? Number(s) : null);

/** Only the columns whose value differs, so an edit never resends values another admin changed meanwhile. */
export function changedFields<T extends Record<string, unknown>>(before: T, after: T): Partial<T> {
  return Object.fromEntries(Object.entries(after).filter(([k, v]) => JSON.stringify(before[k] ?? null) !== JSON.stringify(v ?? null))) as Partial<T>;
}

export function toInput(f: MatchForm): MatchInput {
  const kind = f.isBye ? 'bye' : f.isForfeit ? 'forfeit' : 'normal';
  // byes/forfeits and matches not played yet carry no score (hidden inputs must not be saved)
  const result = kind !== 'normal' || f.status === 'scheduled' || f.status === 'postponed';
  return {
    number: Number(f.number),
    kickoffAt: bangkokLocalToIso(f.kickoffLocal),
    homeTeamId: f.homeTeamId,
    awayTeamId: kind === 'bye' ? null : f.awayTeamId,
    homeScore: result ? null : int(f.homeScore),
    awayScore: result ? null : int(f.awayScore),
    status: kind !== 'normal' ? 'finished' : f.status,
    kind,
    forfeitTeamId: kind === 'forfeit' ? (f.forfeitSide === 'home' ? f.homeTeamId : f.awayTeamId) : null,
    stage: f.stage,
    round: f.stage === 'knockout' ? f.round : null,
    slot: f.stage === 'knockout' ? int(f.slot) : null,
    homePenalties: result ? null : int(f.homePens),
    awayPenalties: result ? null : int(f.awayPens),
  };
}

export function toRow(i: MatchInput, f: MatchForm, seasonId: string, divisionId: string) {
  const ko = i.stage === 'knockout';
  return {
    season_id: seasonId, division_id: divisionId, number: i.number, kickoff_at: i.kickoffAt,
    home_team_id: i.homeTeamId, away_team_id: i.awayTeamId, home_score: i.homeScore, away_score: i.awayScore,
    status: i.status, kind: i.kind, forfeit_team_id: i.forfeitTeamId, stage: i.stage, round: i.round, slot: i.slot,
    home_penalties: i.homePenalties, away_penalties: i.awayPenalties,
    home_label: ko && f.homeLabel.trim() ? f.homeLabel.trim() : null,
    away_label: ko && f.awayLabel.trim() ? f.awayLabel.trim() : null,
  };
}

export function fromMatch(m: Match): MatchForm {
  const s = (n: number | null) => (n === null ? '' : String(n));
  return {
    stage: m.stage, round: m.round, slot: s(m.slot), number: String(m.number), kickoffLocal: isoToBangkokLocal(m.kickoffAt),
    homeTeamId: m.homeTeamId, awayTeamId: m.awayTeamId, isBye: m.kind === 'bye', isForfeit: m.kind === 'forfeit',
    forfeitSide: m.forfeitTeamId && m.forfeitTeamId === m.homeTeamId ? 'home' : 'away', status: m.status,
    homeScore: s(m.homeScore), awayScore: s(m.awayScore), homePens: s(m.homePenalties), awayPens: s(m.awayPenalties),
    homeLabel: m.homeLabel ?? '', awayLabel: m.awayLabel ?? '',
  };
}

export function contextFor(teams: Team[], matches: Match[], rule: PointsRule, bracketSize: number | null, editingId: string | null): MatchContext {
  const others = matches.filter((m) => m.id !== editingId);
  return {
    divisionTeamIds: new Set(teams.map((t) => t.id)),
    takenNumbers: others.map((m) => m.number),
    rule,
    teamGroup: new Map(teams.map((t) => [t.id, t.groupId])),
    takenSlots: others.filter((m) => m.slot !== null).map((m) => m.slot!),
    bracketSize: (bracketSize as BracketSize | null) ?? null,
  };
}
