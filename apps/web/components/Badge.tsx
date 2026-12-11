const STYLES = {
  live: 'bg-[#fdecec] text-live-ink',
  draw: 'bg-[#e1e5eb] text-ink-2',
  bye: 'bg-win-tint text-win',
  post: 'bg-post-tint text-post',
  info: 'bg-navy-tint text-navy',
} as const;

export function Badge({ kind, children }: { kind: keyof typeof STYLES; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${STYLES[kind]}`}>
      {kind === 'live' && <span className="live-dot" aria-hidden />}
      {children}
    </span>
  );
}
