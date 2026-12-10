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
  eliminated: boolean;
}

export interface Match {
  id: string;
  divisionId: DivisionId;
  number: number;
  /** ISO timestamp (UTC) or null when not scheduled yet */
  kickoffAt: string | null;
  homeTeamId: string;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  kind: MatchKind;
  forfeitTeamId: string | null;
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
}
