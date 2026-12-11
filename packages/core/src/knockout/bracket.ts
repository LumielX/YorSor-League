import { matchOutcome, type SideOutcome } from '../matches/outcome';
import type { KnockoutRound, Match } from '../types';

export type BracketSize = 4 | 8 | 16;
export interface Feed { kind: 'winner' | 'loser'; slot: number }
export interface SlotDef { slot: number; round: KnockoutRound; home: Feed | null; away: Feed | null }

export const ROUND_LABELS: Record<KnockoutRound, string> = {
  r16: 'รอบ 16 ทีม',
  qf: 'รอบ 8 ทีม',
  sf: 'รองชนะเลิศ',
  final: 'ชิงชนะเลิศ',
  third: 'ชิงอันดับ 3',
};

const ROUNDS_BY_SIZE: Record<BracketSize, KnockoutRound[]> = {
  4: ['sf', 'final'],
  8: ['qf', 'sf', 'final'],
  16: ['r16', 'qf', 'sf', 'final'],
};

/** Slots ("คู่ที่ N"): first round 1…size/2, then each round in order; final = size−1, third place = size. */
export function bracketLayout(size: BracketSize): SlotDef[] {
  const out: SlotDef[] = [];
  let prev: number[] = [];
  let next = 1;
  for (const round of ROUNDS_BY_SIZE[size]) {
    const count = prev.length ? prev.length / 2 : size / 2;
    const current: number[] = [];
    for (let k = 0; k < count; k++) {
      const slot = next++;
      current.push(slot);
      out.push({
        slot,
        round,
        home: prev.length ? { kind: 'winner', slot: prev[2 * k]! } : null,
        away: prev.length ? { kind: 'winner', slot: prev[2 * k + 1]! } : null,
      });
    }
    if (round === 'sf') {
      // third place is played by the semifinal losers; it is numbered last
      out.push({ slot: size, round: 'third', home: { kind: 'loser', slot: current[0]! }, away: { kind: 'loser', slot: current[1]! } });
    }
    prev = current;
  }
  return out.sort((a, b) => a.slot - b.slot);
}

export function knockoutWinner(m: Match): string | null {
  if (m.status !== 'finished') return null;
  if (m.kind === 'bye') return m.homeTeamId ?? m.awayTeamId;
  const o = matchOutcome(m);
  return o.home === 'win' ? m.homeTeamId : o.away === 'win' ? m.awayTeamId : null;
}

export function knockoutLoser(m: Match): string | null {
  if (m.status !== 'finished' || m.kind === 'bye') return null;
  const o = matchOutcome(m);
  return o.home === 'loss' ? m.homeTeamId : o.away === 'loss' ? m.awayTeamId : null;
}

/** Knockout losers are out; semifinal losers only once their division's third-place match is finished (spec 7.3). */
export function knockoutEliminated(matches: Match[]): Set<string> {
  const ko = matches.filter((m) => m.stage === 'knockout' && m.status === 'finished');
  const thirdDone = new Set(ko.filter((m) => m.round === 'third').map((m) => m.divisionId));
  const out = new Set<string>();
  for (const m of ko) {
    const loser = knockoutLoser(m);
    if (loser && (m.round !== 'sf' || thirdDone.has(m.divisionId))) out.add(loser);
  }
  return out;
}

export interface SideView {
  teamId: string | null;
  /** shown when the team is not known yet */
  placeholder: string | null;
  score: number | null;
  penalties: number | null;
  outcome: SideOutcome;
}
export interface BracketMatchView { slot: number; round: KnockoutRound; match: Match | null; home: SideView; away: SideView }

function side(match: Match | null, which: 'home' | 'away', feed: Feed | null, outcome: SideOutcome): SideView {
  const teamId = match ? (which === 'home' ? match.homeTeamId : match.awayTeamId) : null;
  const label = match ? (which === 'home' ? match.homeLabel : match.awayLabel) : null;
  // the empty side of a bye has no opponent to announce
  const placeholder = teamId !== null || match?.kind === 'bye' ? null
    : feed ? `${feed.kind === 'winner' ? 'ผู้ชนะ' : 'ผู้แพ้'}คู่ที่ ${feed.slot}`
      : label;
  return {
    teamId,
    placeholder,
    score: match ? (which === 'home' ? match.homeScore : match.awayScore) : null,
    penalties: match ? (which === 'home' ? match.homePenalties : match.awayPenalties) : null,
    outcome,
  };
}

export function buildBracket(size: BracketSize, matches: Match[]): {
  rounds: { round: KnockoutRound; label: string; matches: BracketMatchView[] }[];
  third: BracketMatchView;
} {
  const bySlot = new Map(matches.filter((m) => m.stage === 'knockout' && m.slot !== null).map((m) => [m.slot!, m]));
  const views = bracketLayout(size).map((def): BracketMatchView => {
    const match = bySlot.get(def.slot) ?? null;
    const o = match ? matchOutcome(match) : { home: null, away: null };
    return { slot: def.slot, round: def.round, match, home: side(match, 'home', def.home, o.home), away: side(match, 'away', def.away, o.away) };
  });
  const rounds = ROUNDS_BY_SIZE[size].map((round) => ({ round, label: ROUND_LABELS[round], matches: views.filter((v) => v.round === round) }));
  return { rounds, third: views.find((v) => v.round === 'third')! };
}
