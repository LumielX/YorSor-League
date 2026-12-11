import type { Team } from '@yorsor/core';

/** Uploaded logo over the team colour; if the image fails, the colour disc remains (alt="" hides the broken-image icon). */
export function TeamLogo({ team, size = 26, faded = false }: { team: Team | null; size?: number; faded?: boolean }) {
  if (!team) {
    return <span aria-hidden className="inline-block shrink-0 rounded-full border-[1.5px] border-dashed border-[#aeb7c6]" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden
      className={`relative inline-block shrink-0 overflow-hidden rounded-full ${faded ? 'opacity-50 grayscale' : ''}`}
      style={{ width: size, height: size, backgroundColor: team.color }}
    >
      {team.logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- logos are pre-sized webp; avoids image-optimisation quota
        <img src={team.logoUrl} alt="" width={size} height={size} loading="lazy" decoding="async" className="size-full object-cover" />
      )}
    </span>
  );
}
