'use client';

import { DIVISIONS } from '@yorsor/core';
import { useCallback, useRef, useState } from 'react';
import type { HomeView as Data } from '@/lib/data';
import { jitter, useLive } from '@/lib/useLive';
import { homeKey, isAhead, parseHomeKey } from '@/lib/versioning';
import { HomeView } from './HomeView';

export function LiveHome({ initial, todayKey }: { initial: Data; todayKey: string }) {
  const [data, setData] = useState(initial);
  const shown = useRef(initial.key);

  const refresh = useCallback(async (versions?: Record<string, number>) => {
    let url = '/api/home';
    if (versions) {
      const cur = parseHomeKey(shown.current);
      const merged = Object.fromEntries(DIVISIONS.map((d, i) => [d.id, Math.max(cur.versions[i] ?? 0, versions[d.id] ?? 0)]));
      const wanted = homeKey(cur.seasonId === '-' ? null : cur.seasonId, merged);
      if (!isAhead(wanted, shown.current)) return;
      url += `?k=${encodeURIComponent(wanted)}`;
      await jitter();
    }
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return;
      const next = (await res.json()) as Data;
      if (isAhead(next.key, shown.current)) { shown.current = next.key; setData(next); }
    } catch { /* keep last data */ }
  }, []);

  useLive({ divisionId: null, onSignal: refresh });
  return <HomeView data={data} todayKey={todayKey} />;
}
