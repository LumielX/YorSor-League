'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DivisionView } from '@/lib/data';
import { useLive } from '@/lib/useLive';
import { FixturesView, type FixturesTab } from './FixturesView';
import { StandingsView } from './StandingsView';

/**
 * Renders a division view and swaps in fresh data whenever its version changes.
 * Pages key this component by division, so switching division always starts from the server's data.
 */
export function LiveDivision({ initial, mode, tab = 'program', query = {} }: {
  initial: DivisionView; mode: 'standings' | 'fixtures'; tab?: FixturesTab; query?: Record<string, string>;
}) {
  const [view, setView] = useState(initial);
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    // a navigation (e.g. another tab) brought server data: keep whichever is newer
    setPrevInitial(initial);
    if (initial.version > view.version) setView(initial);
  }

  const current = useRef(view.version);
  useEffect(() => { current.current = view.version; }, [view.version]);

  const refresh = useCallback(async (version?: number) => {
    if (version !== undefined && version <= current.current) return;
    try {
      // no-store: skip the browser's own HTTP cache; the CDN still answers from its shared cache
      const res = await fetch(`/api/division/${initial.divisionId}${version ? `?v=${version}` : ''}`, { cache: 'no-store' });
      if (!res.ok) return;
      const next = (await res.json()) as DivisionView;
      if (next.version > current.current) { current.current = next.version; setView(next); }
    } catch { /* offline: keep showing the last data; the next signal or poll retries */ }
  }, [initial.divisionId]);

  useLive({ divisionId: initial.divisionId, onSignal: refresh });
  return mode === 'standings' ? <StandingsView view={view} /> : <FixturesView view={view} tab={tab} query={query} />;
}
