'use client';

import { useEffect, useRef } from 'react';
import { browserClient } from './supabase-browser';

const POLL_MS = 15_000;
const DEBOUNCE_MS = 800;

/**
 * Keeps a page fresh (spec §11): listens to `division_versions` over Supabase Realtime and calls
 * `onSignal(newVersion?)`; if the channel cannot connect, polls every 15 s instead. Everything stops
 * while the tab is hidden and resumes (with an immediate refresh) when it becomes visible.
 */
export function useLive({ divisionId, onSignal }: { divisionId: string | null; onSignal: (version?: number) => void }) {
  const signal = useRef(onSignal);
  useEffect(() => { signal.current = onSignal; });

  useEffect(() => {
    const supabase = browserClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let debounce: ReturnType<typeof setTimeout> | null = null;
    let latest: number | undefined;

    const fire = (v?: number) => {
      if (v !== undefined) latest = Math.max(latest ?? 0, v);
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => signal.current(latest), DEBOUNCE_MS);
    };
    const startPolling = () => { poll ??= setInterval(() => signal.current(undefined), POLL_MS); };
    const stopPolling = () => { if (poll) clearInterval(poll); poll = null; };

    const connect = () => {
      channel = supabase
        .channel(`versions:${divisionId ?? 'all'}`)
        .on('postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'division_versions', ...(divisionId ? { filter: `division_id=eq.${divisionId}` } : {}) },
          (payload) => fire(Number((payload.new as { version?: number }).version)))
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') stopPolling();
          else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') startPolling();
        });
    };
    const disconnect = () => {
      stopPolling();
      if (debounce) clearTimeout(debounce);
      if (channel) supabase.removeChannel(channel);
      channel = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') disconnect();
      else { signal.current(undefined); if (new URLSearchParams(location.search).get('live') === 'poll') startPolling(); else connect(); }
    };

    // `?live=poll` forces the fallback path (useful to test what viewers beyond the realtime limit get)
    if (new URLSearchParams(location.search).get('live') === 'poll') startPolling();
    else connect();
    // the first render may come from a just-expired cache entry: check once shortly after load
    const firstCheck = setTimeout(() => signal.current(undefined), 2_000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { clearTimeout(firstCheck); document.removeEventListener('visibilitychange', onVisibility); disconnect(); };
  }, [divisionId]);
}
