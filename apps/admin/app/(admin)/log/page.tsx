import Link from 'next/link';
import { PageHead } from '@/components/PageHead';
import { auditDiff } from '@/lib/auditDiff';
import { SuperOnly } from '@/lib/superOnly';
import { currentAdmin } from '@/lib/supabase/server';

export const metadata = { title: 'ประวัติการแก้ไข' };

const TABLES: Record<string, string> = { matches: 'แมตช์', teams: 'ทีม', groups: 'สาย', brackets: 'สายแข่ง', points_rules: 'กติกาแต้ม', settings: 'ตั้งค่า', admins: 'แอดมิน', seasons: 'ฤดูกาล', audit_log: 'ประวัติการแก้ไขทั้งหมด' };
const OPS: Record<string, string> = { INSERT: 'เพิ่ม', UPDATE: 'แก้', DELETE: 'ลบ', CLEAR: 'ลบ' };

export default async function Log({ searchParams }: PageProps<'/log'>) {
  const sp = await searchParams;
  const { supabase, role } = await currentAdmin();
  if (role !== 'super_admin') return <SuperOnly />;
  let q = supabase.from('audit_log').select('id, at, actor_email, table_name, op, row_id, old_data, new_data').order('id', { ascending: false }).limit(100);
  if (typeof sp.table === 'string' && sp.table in TABLES) q = q.eq('table_name', sp.table);
  if (typeof sp.actor === 'string' && sp.actor) q = q.eq('actor_email', sp.actor);
  const { data, error } = await q;
  return (
    <>
      <PageHead title="ประวัติการแก้ไข" />
      <nav className="flex flex-wrap gap-1.5 px-4 pb-3" aria-label="กรองตามประเภทข้อมูล">
        <Link href="/log" className="flex min-h-11 items-center rounded-full border border-line bg-white px-3 text-[13px]">ทั้งหมด</Link>
        {Object.entries(TABLES).map(([k, v]) => <Link key={k} href={`/log?table=${k}`} aria-current={sp.table === k ? 'true' : undefined} className={`flex min-h-11 items-center rounded-full border px-3 text-[13px] ${sp.table === k ? 'border-navy bg-navy text-white' : 'border-line bg-white'}`}>{v}</Link>)}
      </nav>
      {error && <p className="px-4 text-loss">{error.message}</p>}
      <ul className="space-y-2 px-3 pb-8">
        {(data ?? []).map((r) => (
          <li key={r.id} className="rounded-card bg-white p-3 text-[13px] shadow-[0_1px_3px_rgb(16_61_122/0.10)]">
            <div className="flex flex-wrap gap-x-2 text-ink-3">
              <span>{new Date(r.at).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'medium' })}</span>
              <Link href={`/log?actor=${encodeURIComponent(r.actor_email ?? '')}`} className="font-medium text-navy">{r.actor_email}</Link>
            </div>
            <p className="mt-0.5 font-semibold text-navy-ink">{OPS[r.op] ?? r.op}{TABLES[r.table_name] ?? r.table_name}</p>
            <ul className="mt-1 space-y-0.5">
              {auditDiff(r.op, r.old_data, r.new_data).slice(0, 8).map((c) => (
                <li key={c.field} className="break-all"><span className="text-ink-3">{c.field}:</span> {c.from !== null && <s className="text-loss">{c.from}</s>}{c.from !== null && c.to !== null && ' → '}{c.to !== null && <span className="text-win">{c.to}</span>}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  );
}
