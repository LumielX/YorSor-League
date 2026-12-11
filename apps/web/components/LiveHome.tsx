'use client';

import { useCallback, useRef, useState } from 'react';
import type { HomeView as Data } from '@/lib/data';
import { useLive } from '@/lib/useLive';
import { HomeView } from './HomeView';

export function LiveHome({ initial, versionKey, todayKey }: { initial: Data; versionKey: string; todayKey: string }) {
  const [data, setData] = useState(initial);
  const key = useRef(versionKey);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/home?k=${encodeURIComponent(key.current)}`, { cache: 'no-store' });
      if (!res.ok) return;
      const next = (await res.json()) as Data & { versionKey: string };
      if (next.versionKey !== key.current) { key.current = next.versionKey; setData(next); }
    } catch { /* keep last data */ }
  }, []);
  useLive({ divisionId: null, onSignal: refresh });
  return <HomeView data={data} todayKey={todayKey} />;
}
