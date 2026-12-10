import type { DivisionId, DivisionKey, PointsRule, SportKey } from './types';

export const SPORTS: { key: SportKey; label: string }[] = [
  { key: 'futsal', label: 'ฟุตซอล' },
  { key: 'basketball', label: 'บาสเกตบอล' },
];

export const DIVISIONS: { id: DivisionId; sport: SportKey; key: DivisionKey; label: string }[] = [
  { id: 'futsal-lower', sport: 'futsal', key: 'lower', label: 'ม.ต้น' },
  { id: 'futsal-upper', sport: 'futsal', key: 'upper', label: 'ม.ปลาย' },
  { id: 'basketball-lower', sport: 'basketball', key: 'lower', label: 'ม.ต้น' },
  { id: 'basketball-upper', sport: 'basketball', key: 'upper', label: 'ม.ปลาย' },
  { id: 'basketball-women', sport: 'basketball', key: 'women', label: 'หญิง' },
];

export function divisionsOf(sport: SportKey): DivisionKey[] {
  return DIVISIONS.filter((d) => d.sport === sport).map((d) => d.key);
}

export function toDivisionId(sport: SportKey, key: DivisionKey): DivisionId | null {
  return DIVISIONS.find((d) => d.sport === sport && d.key === key)?.id ?? null;
}

export function parseSelection(
  sport?: string | null,
  div?: string | null,
): { sport: SportKey; div: DivisionKey; divisionId: DivisionId } {
  const s: SportKey = SPORTS.some((x) => x.key === sport) ? (sport as SportKey) : 'futsal';
  const keys = divisionsOf(s);
  const d: DivisionKey = keys.includes(div as DivisionKey) ? (div as DivisionKey) : keys[0]!;
  return { sport: s, div: d, divisionId: toDivisionId(s, d)! };
}

const FUTSAL: PointsRule = { win: 2, draw: 1, loss: 0 };
const BASKETBALL: PointsRule = { win: 1, draw: null, loss: 0 };

export const DEFAULT_POINTS_RULES: Record<DivisionId, PointsRule> = {
  'futsal-lower': FUTSAL,
  'futsal-upper': FUTSAL,
  'basketball-lower': BASKETBALL,
  'basketball-upper': BASKETBALL,
  'basketball-women': BASKETBALL,
};
