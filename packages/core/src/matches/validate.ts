import type { MatchKind, MatchStatus, PointsRule } from '../types';

export interface MatchInput {
  number: number;
  kickoffAt: string | null;
  homeTeamId: string;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  kind: MatchKind;
  forfeitTeamId: string | null;
}

export type MatchErrorCode =
  | 'number_invalid'
  | 'number_taken'
  | 'same_team'
  | 'team_not_in_division'
  | 'away_required'
  | 'bye_has_opponent'
  | 'forfeit_team_invalid'
  | 'score_required'
  | 'score_invalid'
  | 'draw_not_allowed'
  | 'kickoff_required'
  | 'result_kind_invalid';

export interface MatchContext {
  divisionTeamIds: ReadonlySet<string>;
  /** match numbers already used in this division, excluding the match being edited */
  takenNumbers: readonly number[];
  rule: PointsRule;
}

export const MATCH_ERROR_MESSAGES: Record<MatchErrorCode, string> = {
  number_invalid: 'เลขนัดต้องเป็นตัวเลขตั้งแต่ 1 ขึ้นไป',
  number_taken: 'เลขนัดนี้มีอยู่แล้วในประเภทนี้',
  same_team: 'ทีมเดียวกันแข่งกันเองไม่ได้',
  team_not_in_division: 'ไม่พบชื่อทีมนี้ในประเภทนี้ กรุณาเลือกจากรายการ',
  away_required: 'กรุณาเลือกทีมที่ 2 หรือติ๊ก "ชนะบาย"',
  bye_has_opponent: 'แมตช์ชนะบายมีได้ทีมเดียว',
  forfeit_team_invalid: 'กรุณาเลือกทีมที่โดนปรับแพ้',
  score_required: 'กรุณากรอกสกอร์ทั้งสองทีม',
  score_invalid: 'สกอร์ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป',
  draw_not_allowed: 'ประเภทนี้ไม่มีผลเสมอ กรุณาตรวจสกอร์อีกครั้ง',
  kickoff_required: 'กรุณาใส่วันเวลาแข่ง',
  result_kind_invalid: 'ชนะบายและปรับแพ้ต้องเป็นสถานะ "จบแล้ว" และไม่มีสกอร์',
};

const isScore = (n: number | null) => n === null || (Number.isInteger(n) && n >= 0);

export function validateMatch(input: MatchInput, ctx: MatchContext): MatchErrorCode[] {
  const errors = new Set<MatchErrorCode>();
  const { kind, status, homeTeamId, awayTeamId, homeScore, awayScore } = input;

  if (!Number.isInteger(input.number) || input.number < 1) errors.add('number_invalid');
  else if (ctx.takenNumbers.includes(input.number)) errors.add('number_taken');

  if (!ctx.divisionTeamIds.has(homeTeamId)) errors.add('team_not_in_division');

  if (kind === 'bye') {
    if (awayTeamId !== null) errors.add('bye_has_opponent');
  } else if (awayTeamId === null) {
    errors.add('away_required');
  } else {
    if (awayTeamId === homeTeamId) errors.add('same_team');
    if (!ctx.divisionTeamIds.has(awayTeamId)) errors.add('team_not_in_division');
  }

  if (kind === 'forfeit' && (input.forfeitTeamId === null || (input.forfeitTeamId !== homeTeamId && input.forfeitTeamId !== awayTeamId))) {
    errors.add('forfeit_team_invalid');
  }

  if (!isScore(homeScore) || !isScore(awayScore)) errors.add('score_invalid');

  // Mirrors the DB check constraints (supabase/migrations/0001_schema.sql: matches_bye / matches_forfeit / matches_normal).
  if (kind !== 'normal' && (status !== 'finished' || homeScore !== null || awayScore !== null)) errors.add('result_kind_invalid');
  if (kind !== 'forfeit' && input.forfeitTeamId !== null) errors.add('result_kind_invalid');

  if (kind === 'normal' && status === 'finished') {
    if (homeScore === null || awayScore === null) errors.add('score_required');
    else if (homeScore === awayScore && ctx.rule.draw === null) errors.add('draw_not_allowed');
  }

  if (kind === 'normal' && (status === 'scheduled' || status === 'in_progress') && input.kickoffAt === null) {
    errors.add('kickoff_required');
  }

  return [...errors];
}
