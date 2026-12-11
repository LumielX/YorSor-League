export type SportKey = 'futsal' | 'basketball';
export type DivisionKey = 'lower' | 'upper' | 'women';
export type DivisionId =
  | 'futsal-lower'
  | 'futsal-upper'
  | 'basketball-lower'
  | 'basketball-upper'
  | 'basketball-women';
export type MatchStatus = 'scheduled' | 'in_progress' | 'finished' | 'postponed';
export type MatchKind = 'normal' | 'bye' | 'forfeit';
export type Stage = 'group' | 'knockout';
export type KnockoutRound = 'r16' | 'qf' | 'sf' | 'final' | 'third';

/** draw === null means the division has no draws. */
export interface PointsRule {
  win: number;
  draw: number | null;
  loss: number;
}

export interface Team {
  id: string;
  name: string;
  color: string;
  logoUrl: string | null;
  /** null = not assigned to a group yet */
  groupId: string | null;
  /** admin override: true = force eliminated, false = force not eliminated, null = automatic (spec 7.3) */
  eliminatedOverride: boolean | null;
}

export interface Group {
  id: string;
  name: string;
  /** how many teams of this group advance (spec 6.4a) */
  qualifiers: number;
  /** admin-chosen order used to break ties that cross the qualification line (spec 7.2 step 6) */
  tiebreakOrder: string[] | null;
}

export interface Match {
  id: string;
  divisionId: DivisionId;
  number: number;
  /** ISO timestamp (UTC) or null when not scheduled yet */
  kickoffAt: string | null;
  /** null only for a knockout slot whose team is not known yet */
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  kind: MatchKind;
  forfeitTeamId: string | null;
  stage: Stage;
  round: KnockoutRound | null;
  /** knockout bracket match number ("คู่ที่ N") */
  slot: number | null;
  homePenalties: number | null;
  awayPenalties: number | null;
  /** placeholder text for an unknown first-round knockout team, e.g. "ที่ 1 สาย A" */
  homeLabel: string | null;
  awayLabel: string | null;
}

export type Result = 'W' | 'D' | 'L';

export interface FormEntry {
  matchId: string;
  result: Result;
  bye: boolean;
  forfeit: boolean;
}

export interface StandingRow {
  teamId: string;
  rank: number | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: FormEntry[];
  eliminated: boolean;
  /** inside the group's qualification line (spec 7.3) */
  qualifies: boolean;
}

export interface GroupTable {
  group: Group;
  rows: StandingRow[];
  played: number;
  total: number;
  complete: boolean;
  /** a shared rank crosses the qualification line and the admin has not ordered it yet */
  needsDecision: boolean;
  tiedTeamIds: string[];
}
