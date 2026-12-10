export function nextMatchNumber(existing: number[]): number {
  return existing.length ? Math.max(...existing) + 1 : 1;
}
