import { knockoutEliminated } from '../knockout/bracket';
import type { Group, GroupTable, Match, PointsRule, StandingRow, Team } from '../types';
import { computeStandings } from './index';
import type { Tiebreaker } from './rank';

type Opts = { tiebreakers?: Tiebreaker[] };

/** Matches that belong to a group's table: group stage, both teams in the group (a bye needs only its team). */
function matchesOf(ids: ReadonlySet<string>, matches: Match[]): Match[] {
  return matches.filter(
    (m) => m.stage === 'group' && m.homeTeamId !== null && ids.has(m.homeTeamId)
      && (m.kind === 'bye' || (m.awayTeamId !== null && ids.has(m.awayTeamId))),
  );
}

/** Re-orders teams inside each shared-rank block by the admin's order; only fully covered blocks change. */
function applyManualOrder(rows: StandingRow[], order: string[] | null): StandingRow[] {
  if (!order?.length) return rows;
  const pos = new Map(order.map((id, i) => [id, i]));
  const out: StandingRow[] = [];
  for (let i = 0; i < rows.length;) {
    let j = i;
    while (j < rows.length && rows[j]!.rank === rows[i]!.rank) j++;
    const block = rows.slice(i, j);
    if (block.length > 1 && block[0]!.rank !== null && block.every((r) => pos.has(r.teamId))) {
      block.sort((a, b) => pos.get(a.teamId)! - pos.get(b.teamId)!);
      block.forEach((r, k) => out.push({ ...r, rank: rows[i]!.rank! + k }));
    } else {
      out.push(...block);
    }
    i = j;
  }
  return out;
}

interface Ranked { rows: StandingRow[]; played: number; total: number; complete: boolean; tiedTeamIds: string[] }

/** Ranks one group without applying elimination. */
function rankGroup(group: Group, teams: Team[], matches: Match[], rule: PointsRule, opts: Opts): Ranked {
  const members = teams.filter((t) => t.groupId === group.id);
  const ids = new Set(members.map((t) => t.id));
  const own = matchesOf(ids, matches);
  const total = own.length;
  const played = own.filter((m) => m.status === 'finished').length;

  // teams the admin forced out give up their place before the qualification line is drawn
  const forced = new Set(members.filter((t) => t.eliminatedOverride === true).map((t) => t.id));
  const ranked = applyManualOrder(computeStandings(members, own, rule, { tiebreakers: opts.tiebreakers, eliminated: forced }), group.tiebreakOrder);
  const active = ranked.filter((r) => !r.eliminated);
  const q = group.qualifiers;
  const last = active[q - 1];
  const next = active[q];
  const tiedTeamIds = last && next && last.rank !== null && last.rank === next.rank
    ? active.filter((r) => r.rank === last.rank).map((r) => r.teamId)
    : [];
  const rows = ranked.map((r) => ({ ...r, qualifies: !r.eliminated && active.indexOf(r) < q && !tiedTeamIds.includes(r.teamId) }));
  return { rows, played, total, complete: total > 0 && played === total, tiedTeamIds };
}

/** Teams that are out (spec 7.3): admin override, else finished group outside the line, else lost in the knockout. */
export function eliminatedTeams(groups: Group[], teams: Team[], matches: Match[], rule: PointsRule, opts: Opts = {}): Set<string> {
  const out = new Set<string>();
  for (const g of groups) {
    const r = rankGroup(g, teams, matches, rule, opts);
    if (!r.complete) continue;
    for (const row of r.rows) if (!row.qualifies && !r.tiedTeamIds.includes(row.teamId)) out.add(row.teamId);
  }
  for (const id of knockoutEliminated(matches)) out.add(id);
  for (const t of teams) {
    if (t.eliminatedOverride === true) out.add(t.id);
    if (t.eliminatedOverride === false) out.delete(t.id);
  }
  return out;
}

export function computeGroupTables(groups: Group[], teams: Team[], matches: Match[], rule: PointsRule, opts: Opts = {}): GroupTable[] {
  const out = eliminatedTeams(groups, teams, matches, rule, opts);
  return groups.map((group) => {
    const r = rankGroup(group, teams, matches, rule, opts);
    const rows = r.rows.map((row) => (out.has(row.teamId) ? { ...row, eliminated: true, qualifies: false, rank: null } : row));
    return {
      group,
      rows: [...rows.filter((x) => !x.eliminated), ...rows.filter((x) => x.eliminated)],
      played: r.played,
      total: r.total,
      complete: r.complete,
      needsDecision: r.complete && r.tiedTeamIds.length > 0,
      tiedTeamIds: r.tiedTeamIds,
    };
  });
}
