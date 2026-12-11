import { formatTime, type GroupTable, type StandingRow, type Team } from '@yorsor/core';
import type { DivisionView } from '@/lib/data';
import { TeamLogo } from '@yorsor/ui';

const FORM_STYLE = { W: 'bg-win', D: 'bg-[#6a7383]', L: 'bg-loss' } as const;
const FORM_TEXT = { W: 'ช', D: 'ส', L: 'พ' } as const;

function progress(t: GroupTable) {
  if (t.total === 0 || t.played === 0) return { text: 'ยังไม่เริ่มแข่ง', cls: 'text-ink-3' };
  if (t.complete) return { text: 'แข่งครบแล้ว', cls: 'font-medium text-win' };
  return { text: `แข่งแล้ว ${t.played} จาก ${t.total} นัด`, cls: 'text-ink-3' };
}

function Row({ r, team, showPlayed, showDraw, started }: { r: StandingRow; team: Team; showPlayed: boolean; showDraw: boolean; started: boolean }) {
  const out = r.eliminated;
  const cell = 'h-11 whitespace-nowrap border-b border-line-soft px-2 text-right';
  const sticky = 'sticky z-[1] bg-white group-even:bg-[#fafbfd]';
  return (
    <tr className={`group ${out ? 'text-faded' : ''}`}>
      <td className={`${cell} ${sticky} left-0 w-[34px] pl-3 text-left font-semibold ${r.qualifies && started ? 'shadow-[inset_4px_0_0_var(--color-navy)]' : ''}`}>
        {r.rank ?? ''}
        {r.qualifies && started && <span className="sr-only">เข้ารอบ</span>}
      </td>
      <td className={`${cell} ${sticky} left-[34px] w-[176px] max-w-[176px] text-left shadow-[6px_0_6px_-6px_rgb(14_34_68/0.18)]`}>
        <span className="flex items-center gap-2 font-medium">
          <TeamLogo team={team} faded={out} />
          <span className="max-w-[128px] truncate" title={team.name}>{team.name}</span>
        </span>
      </td>
      {showPlayed && <td className={`${cell} num`}>{r.played}</td>}
      <td className={`${cell} num`}>{r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff < 0 ? `−${-r.goalDiff}` : 0}</td>
      <td className={`${cell} num ${out ? 'text-[13px] font-semibold text-loss' : 'font-bold text-navy-ink'}`}>{out ? 'ตกรอบ' : r.points}</td>
      <td className={`${cell} num`}>{r.won}</td>
      {showDraw && <td className={`${cell} num`}>{r.drawn}</td>}
      <td className={`${cell} num`}>{r.lost}</td>
      <td className={`${cell} num`}>{r.goalsFor}</td>
      <td className={`${cell} num`}>{r.goalsAgainst}</td>
      <td className={`${cell} pr-3`}>
        <span className="flex justify-end gap-[3px]">
          {r.form.map((f) => (
            <span key={f.matchId} title={f.bye ? 'ชนะบาย' : f.forfeit ? (f.result === 'W' ? 'ชนะ (คู่แข่งโดนปรับแพ้)' : 'ปรับแพ้') : undefined}
              className={`grid size-[18px] place-items-center rounded-[4px] text-[11px] font-semibold text-white ${FORM_STYLE[f.result]}`}>
              {FORM_TEXT[f.result]}
            </span>
          ))}
        </span>
      </td>
    </tr>
  );
}

function GroupSection({ t, view }: { t: GroupTable; view: DivisionView }) {
  const p = progress(t);
  const base = 'h-[34px] whitespace-nowrap border-b border-line bg-white px-2 text-[12px] font-medium text-ink-3';
  const head = `${base} text-right`;
  return (
    <section aria-labelledby={`g-${t.group.id}`} className="mt-5">
      <div className="flex items-baseline justify-between px-4 pb-2">
        <h2 id={`g-${t.group.id}`} className="text-[16px] font-semibold text-navy-ink">สาย {t.group.name}</h2>
        <span className={`text-[12px] ${p.cls}`}>{p.text}</span>
      </div>
      {t.needsDecision && (
        <p className="mx-3 mb-2 rounded-[10px] bg-post-tint px-3 py-2 text-[12px] text-post">อันดับเท่ากันตรงเส้นเข้ารอบ รอกรรมการตัดสิน</p>
      )}
      <div className="scroll-x mx-3 rounded-card bg-card shadow-[0_1px_3px_rgb(16_61_122/0.10)]" tabIndex={0} role="region" aria-label={`ตารางคะแนนสาย ${t.group.name} (เลื่อนแนวนอนได้)`}>
        <table className="w-full min-w-[600px] border-separate border-spacing-0">
          <thead>
            <tr>
              <th scope="col" className={`${base} sticky left-0 z-[1] w-[34px] pl-3 text-left`}>#</th>
              <th scope="col" className={`${base} sticky left-[34px] z-[1] text-left`}>ทีม</th>
              {view.showPlayed && <th scope="col" className={head}>แข่ง</th>}
              <th scope="col" className={head}>ผลต่าง</th>
              <th scope="col" className={head}>แต้ม</th>
              <th scope="col" className={head}>ชนะ</th>
              {view.showDraw && <th scope="col" className={head}>เสมอ</th>}
              <th scope="col" className={head}>แพ้</th>
              <th scope="col" className={head}>ได้</th>
              <th scope="col" className={head}>เสีย</th>
              <th scope="col" className={`${head} pr-3`}>ฟอร์ม</th>
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r) => (
              <Row key={r.teamId} r={r} team={view.teams[r.teamId]!} showPlayed={view.showPlayed} showDraw={view.showDraw} started={t.played > 0} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function StandingsView({ view }: { view: DivisionView }) {
  const hasTeams = Object.keys(view.teams).length > 0;
  const qualifiers = [...new Set(view.tables.map((t) => t.group.qualifiers))];
  return (
    <div className="mx-auto max-w-5xl pb-10">
      <div className="flex items-baseline justify-between px-4 pt-4">
        <h1 className="text-[18px] font-semibold text-navy-ink">{view.sportLabel} {view.divisionLabel} · รอบแบ่งสาย</h1>
        {hasTeams && view.updatedAt && <span className="text-[12px] text-ink-3">อัปเดต {formatTime(view.updatedAt)} น.</span>}
      </div>
      {!hasTeams && <p className="px-4 py-10 text-center text-ink-2">ยังไม่มีทีมในประเภทนี้</p>}
      {view.tables.map((t) => <GroupSection key={t.group.id} t={t} view={view} />)}
      {hasTeams && view.ungrouped.length > 0 && (
        <section className="mt-6 px-4" aria-labelledby="ungrouped">
          <h2 id="ungrouped" className="text-[16px] font-semibold text-navy-ink">ยังไม่จัดสาย</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {view.ungrouped.map((t) => (
              <li key={t.id} className="flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 shadow-[0_1px_2px_rgb(16_61_122/0.10)]">
                <TeamLogo team={t} size={22} /><span className="max-w-[200px] truncate" title={t.name}>{t.name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {view.tables.length > 0 && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-4 text-[12px] text-ink-2">
          <span><span className="mr-1.5 inline-block h-3 w-1 bg-navy align-[-2px]" />เข้ารอบแพ้คัดออก{qualifiers.length === 1 ? ` (${qualifiers[0]} ทีมแรกของสาย)` : ''}</span>
          <span>เลขอันดับซ้ำ = อันดับร่วม</span>
          <span className="md:hidden">เลื่อนตารางไปทางขวาเพื่อดูสถิติทั้งหมด</span>
        </p>
      )}
    </div>
  );
}
