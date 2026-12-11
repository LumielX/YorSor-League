const HIDDEN = new Set(['id', 'created_at', 'updated_at', 'season_id', 'is_sample']);

const show = (v: unknown): string => (v === null || v === undefined ? '–' : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v));

/** Fields that changed in one audit row, for the super admin's log view. */
export function auditDiff(op: string, oldData: Record<string, unknown> | null, newData: Record<string, unknown> | null) {
  const keys = [...new Set([...Object.keys(oldData ?? {}), ...Object.keys(newData ?? {})])].filter((k) => !HIDDEN.has(k));
  if (op === 'INSERT') return keys.map((field) => ({ field, from: null, to: show(newData?.[field]) }));
  if (op === 'DELETE') return keys.map((field) => ({ field, from: show(oldData?.[field]), to: null }));
  return keys
    .filter((k) => JSON.stringify(oldData?.[k] ?? null) !== JSON.stringify(newData?.[k] ?? null))
    .map((field) => ({ field, from: show(oldData?.[field]), to: show(newData?.[field]) }));
}
