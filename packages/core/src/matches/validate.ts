import { bracketLayout, type BracketSize } from '../knockout/bracket';
import type { KnockoutRound, MatchKind, MatchStatus, PointsRule, Stage } from '../types';

export interface MatchInput {
  number: number;
  kickoffAt: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  kind: MatchKind;
  forfeitTeamId: string | null;
  stage: Stage;
  round: KnockoutRound | null;
  slot: number | null;
  homePenalties: number | null;
  awayPenalties: number | null;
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
  | 'result_kind_invalid'
  | 'team_not_in_group'
  | 'teams_required'
  | 'penalties_required'
  | 'penalties_invalid'
  | 'slot_invalid';

export interface MatchContext {
  divisionTeamIds: ReadonlySet<string>;
  /** match numbers already used in this division, excluding the match being edited */
  takenNumbers: readonly number[];
  rule: PointsRule;
  /** team id → group id (null = no group) */
  teamGroup: ReadonlyMap<string, string | null>;
  /** knockout slots already used in this division, excluding the match being edited */
  takenSlots: readonly number[];
  /** null = this division has no bracket yet */
  bracketSize: BracketSize | null;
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
  team_not_in_group: 'ทีมรอบแบ่งสายต้องอยู่สายเดียวกัน',
  teams_required: 'กรุณาเลือกทั้งสองทีมก่อนเริ่มแข่งหรือบันทึกผล',
  penalties_required: 'รอบแพ้คัดออกเสมอไม่ได้ กรุณากรอกผลลูกโทษ',
  penalties_invalid: 'ลูกโทษใช้ได้เฉพาะรอบแพ้คัดออกที่เสมอ และห้ามเท่ากัน',
  slot_invalid: 'ช่องสายแข่งไม่ถูกต้องหรือถูกใช้แล้ว',
};

const isCount = (n: number | null) => n === null || (Number.isInteger(n) && n >= 0);

export function validateMatch(input: MatchInput, ctx: MatchContext): MatchErrorCode[] {
  const errors = new Set<MatchErrorCode>();
  const { kind, status, stage, homeTeamId, awayTeamId, homeScore, awayScore, homePenalties, awayPenalties } = input;
  const knockout = stage === 'knockout';
  const open = status === 'scheduled' || status === 'postponed';
  const placeholderAllowed = knockout && kind === 'normal' && open;

  if (!Number.isInteger(input.number) || input.number < 1) errors.add('number_invalid');
  else if (ctx.takenNumbers.includes(input.number)) errors.add('number_taken');

  // teams
  if (homeTeamId === null) {
    if (!placeholderAllowed) errors.add('teams_required');
  } else if (!ctx.divisionTeamIds.has(homeTeamId)) errors.add('team_not_in_division');

  if (kind === 'bye') {
    if (awayTeamId !== null) errors.add('bye_has_opponent');
  } else if (awayTeamId === null) {
    if (!placeholderAllowed) errors.add(knockout ? 'teams_required' : 'away_required');
  } else {
    if (awayTeamId === homeTeamId) errors.add('same_team');
    if (!ctx.divisionTeamIds.has(awayTeamId)) errors.add('team_not_in_division');
  }

  if (!knockout && homeTeamId !== null) {
    const g = ctx.teamGroup.get(homeTeamId) ?? null;
    const other = kind === 'bye' ? g : awayTeamId === null ? g : ctx.teamGroup.get(awayTeamId) ?? null;
    if (g === null || other !== g) errors.add('team_not_in_group');
  }

  if (kind === 'forfeit' && (input.forfeitTeamId === null || (input.forfeitTeamId !== homeTeamId && input.forfeitTeamId !== awayTeamId))) {
    errors.add('forfeit_team_invalid');
  }

  if (!isCount(homeScore) || !isCount(awayScore)) errors.add('score_invalid');

  // Mirrors the DB check constraints (matches_bye / matches_forfeit / matches_normal).
  if (kind !== 'normal' && (status !== 'finished' || homeScore !== null || awayScore !== null)) errors.add('result_kind_invalid');
  if (kind !== 'forfeit' && input.forfeitTeamId !== null) errors.add('result_kind_invalid');

  const tied = homeScore !== null && homeScore === awayScore;
  if (kind === 'normal' && status === 'finished') {
    if (homeScore === null || awayScore === null) errors.add('score_required');
    else if (tied && !knockout && ctx.rule.draw === null) errors.add('draw_not_allowed');
  }

  // penalties: only a finished knockout draw, both present and different
  const hasPens = homePenalties !== null || awayPenalties !== null;
  const shootout = knockout && kind === 'normal' && status === 'finished' && tied;
  if (shootout && !hasPens) errors.add('penalties_required');
  if (hasPens && (!shootout || homePenalties === null || awayPenalties === null || homePenalties === awayPenalties
    || !isCount(homePenalties) || !isCount(awayPenalties))) errors.add('penalties_invalid');

  // bracket slot
  if (knockout) {
    const def = ctx.bracketSize ? bracketLayout(ctx.bracketSize).find((d) => d.slot === input.slot) : undefined;
    if (!def || def.round !== input.round || ctx.takenSlots.includes(input.slot!)) errors.add('slot_invalid');
  } else if (input.slot !== null || input.round !== null) {
    errors.add('slot_invalid');
  }

  const teamsKnown = homeTeamId !== null && (kind === 'bye' || awayTeamId !== null);
  if (kind === 'normal' && (status === 'scheduled' || status === 'in_progress') && input.kickoffAt === null && teamsKnown) {
    errors.add('kickoff_required');
  }

  return [...errors];
}
