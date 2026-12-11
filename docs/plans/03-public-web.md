# Phase 3: Public Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เว็บสาธารณะ `apps/web` (ไม่มีล็อกอิน) — หน้าโฮม, อันดับแยกสาย, ตารางแข่ง 3 แท็บ (โปรแกรม / ผลการแข่งขัน / รอบแพ้คัดออก) ตาม `design/mockups/` อัปเดตสดผ่าน Supabase Realtime + polling 15 วินาทีผ่าน CDN cache

**Architecture:** Next.js 16 App Router + Tailwind 4 · หน้าเป็น Server Components ที่เรียก `lib/data.ts` (อ่านด้วย anon key ฝั่ง server, แปลงแถว DB → type ของ `@yorsor/core`, แล้วคำนวณด้วย core) · ข้อมูลชุดเดียวกันเปิดเป็น JSON ที่ `/api/division/[id]` และ `/api/home` พร้อม `Cache-Control: public, s-maxage=10, stale-while-revalidate=20` · Client component `LiveRefresh` subscribe ตาราง `division_versions` แล้วเรียก `router.refresh()` (หรือ fetch JSON) เมื่อเวอร์ชันเปลี่ยน, ถ้า realtime ใช้ไม่ได้ให้ polling 15 วินาที, หยุดเมื่อแท็บซ่อน

**Tech Stack:** Next.js 16.5, React 19.3, Tailwind CSS 4.3 (`@tailwindcss/postcss`), `@supabase/supabase-js` 2.120, `next/font/google` (Prompt), Vitest สำหรับ mapping/view-model

**Spec:** `docs/spec.md` ข้อ 4, 9, 11 · Mockups: `design/mockups/*.html` (tokens: `design/mockups/base.css`) · Core: `packages/core/src/index.ts`

## Global Constraints
- ดู `00-roadmap.md` · เครดิตเฉพาะท้ายหน้าโฮม · ไม่มีลิงก์ไปเว็บแอดมิน · ไม่มี secret key ใน `apps/web` (มีแค่ `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- อ่านเอกสาร Next.js ที่ติดมากับแพ็กเกจ (`node_modules/next/dist/docs/`) ก่อนใช้ API ที่เกี่ยวกับ caching / searchParams / route handlers — เวอร์ชัน 16 ต่างจากความจำของโมเดล
- URL: `/standings?sport=&div=`, `/fixtures?sport=&div=&tab=program|results|bracket` ค่าผิด → `parseSelection` ของ core
- ภาษาไทยทั้งหมด วันที่ใช้ `formatThaiDate`/`formatTime` ของ core

## Review Focus
1. ประเภทที่ไม่มีทีม/สาย/แมตช์/สายแข่ง → empty state ไทย ไม่ error (T3–T5)
2. ชื่อทีมยาว 44 ตัวอักษร → ไม่ล้นทั้งตาราง การ์ด และสายแข่ง (T4–T5, ตรวจใน T8)
3. Supabase ล่ม/ช้า ตอนโหลดหน้า → หน้าแจ้ง "โหลดข้อมูลไม่สำเร็จ ลองใหม่" แทนหน้าขาว (T2 `error.tsx`)
4. realtime ต่อไม่ได้ → polling ยังอัปเดตภายใน 15–30 วินาที (T7, ตรวจใน T8)
5. ทีมที่ถูกลบโลโก้/โลโก้โหลดไม่ขึ้น → วงกลมสีประจำทีมแทน (T3 `TeamLogo`)

---

### T1: Scaffold `apps/web`
- Files: `apps/web/{package.json,next.config.ts,tsconfig.json,postcss.config.mjs,app/layout.tsx,app/globals.css,.env.example}` + `apps/web/.env.local` (ไม่ commit)
- `next.config.ts`: `transpilePackages: ['@yorsor/core']`, `images.remotePatterns` สำหรับ `*.supabase.co/storage/v1/object/public/team-logos/**`
- `globals.css`: Tailwind 4 `@import "tailwindcss"` + `@theme` tokens จาก `design/mockups/base.css` (navy/gold/win/loss/draw/ink…) + selection/scrollbar/focus-ring theming
- `layout.tsx`: `lang="th"`, Prompt (400–800) ผ่าน `next/font/google`, metadata title "YorSor-League"
- ✔ `npm run build -w apps/web` ผ่าน, `npm run dev -w apps/web` เปิดหน้าได้ · Commit `chore(web): scaffold Next.js 16 public site`

### T2: Data layer + JSON API
- Files: `apps/web/lib/supabase.ts` (client ฝั่ง server, anon), `lib/map.ts` (แถว DB → core types), `lib/data.ts`, `app/api/division/[id]/route.ts`, `app/api/home/route.ts`, `app/error.tsx`, `test/map.test.ts`
- Interfaces:
```ts
// lib/map.ts — pure, tested
toTeam(row, logoBaseUrl): Team; toMatch(row): Match; toGroup(row): Group; toRule(row): PointsRule
// lib/data.ts
interface DivisionView { divisionId: DivisionId; season: string; rule: PointsRule; showPlayed: boolean; showDraw: boolean; version: number;
  teams: Record<string, Team>; tables: GroupTable[]; ungrouped: Team[]; fixtures: ReturnType<typeof groupFixtures>;
  bracket: ReturnType<typeof buildBracket> | null; groupName: Record<string, string> }
getDivisionView(id: DivisionId): Promise<DivisionView>
interface HomeView { live: MatchCardData[]; dayKey: string | null; today: MatchCardData[]; latest: MatchCardData[] } // MatchCardData = match + teams + divisionId
getHomeView(nowIso: string): Promise<HomeView>
```
- `getDivisionView` อ่านเฉพาะฤดูกาลปัจจุบัน (seasons.is_current) · eliminated/qualifies มาจาก core `computeGroupTables` · version จาก `division_versions`
- Caching: ตามเอกสาร Next 16 ที่ติดมา (เลือกกลไกที่แคชข้อมูลข้ามคำขอได้ ~10 วินาที) — บันทึกเป็น Ruling
- ✔ เทสต์ `map.test.ts` (RED→GREEN: แปลง stage/round/penalties/labels/null ครบ, logo URL ประกอบถูก) · `curl /api/division/futsal-lower` ได้ JSON + header cache · Commit `feat(web): data layer and cached JSON API`

### T3: Shell + shared components
- Files: `app/(site)/layout.tsx` (header กรมท่า + nav "อันดับ/ตารางแข่ง"), `components/{SportSelector,TeamLogo,MatchCard,StatusBadge,Banner}.tsx`
- `SportSelector` = ลิงก์ `<a>` (ทำงานได้แม้ JS ไม่โหลด) แท็บกีฬา + pill ประเภท, `aria-current`
- `MatchCard` รองรับ: ยังไม่แข่ง (เวลา), กำลังแข่ง (จุดแดง + "กำลังแข่ง"), จบแล้ว (เขียว/แดง + ✓), เสมอ, ลูกโทษ "(ลูกโทษ 4–3)", ชนะบาย, ปรับแพ้ + หมายเหตุ, เลื่อน, meta "สาย A · นัดที่ 3" หรือ "รอบ 8 ทีม · นัดที่ 15", ป้ายกีฬาบนหน้าโฮม
- `TeamLogo`: รูปจาก Storage ขนาดคงที่ + พื้นสีทีม, ถ้าโหลดไม่ได้เหลือวงกลมสีทีม
- Commit `feat(web): site shell, sport selector and match card`

### T4: หน้าอันดับ `/standings`
- ตารางแยกสายตาม `design/mockups/standings.html`: sticky อันดับ+ทีม, คอลัมน์มือถือ อันดับ/ทีม/แข่ง/ผลต่าง/แต้ม ก่อน, แถบ "เข้ารอบ", ตกรอบท้ายตาราง, หัวสายบอกความคืบหน้า, ซ่อนคอลัมน์แข่ง/เสมอตามข้อ 9.3, "ยังไม่จัดสาย", empty states
- Commit `feat(web): standings page with group tables`

### T5: หน้าตารางแข่ง `/fixtures`
- แท็บ โปรแกรม / ผลการแข่งขัน / รอบแพ้คัดออก ตาม `fixtures.html`, `results.html`, `bracket.html` · สายแข่งเลื่อนแนวนอน, ชิงอันดับ 3 แยกกล่อง, ป้ายช่องว่าง, "ยังไม่ถึงรอบแพ้คัดออก"
- Commit `feat(web): fixtures page with programme, results and bracket`

### T6: หน้าโฮม + 404
- ตาม `home.html`: hero + 2 ปุ่ม, "กำลังแข่ง", "วันนี้/วันแข่งถัดไป", "ผลล่าสุด" (8 นัด) รวมทุกกีฬา, การ์ดลิงก์ไป `/fixtures?sport=&div=`, เครดิตท้ายหน้า, empty state · `not-found.tsx` ไทย
- Commit `feat(web): home page and 404`

### T7: อัปเดตสด + keepalive
- Files: `components/LiveRefresh.tsx` (client), `lib/supabase-browser.ts`, `app/api/keepalive/route.ts`, `vercel.json` (cron วันละครั้ง)
- พฤติกรรม: subscribe `postgres_changes` บน `division_versions` (filter division ที่ดูอยู่; หน้าโฮม = ทุก division) → `router.refresh()` debounce 1 วินาที · ถ้า channel `CHANNEL_ERROR`/`TIMED_OUT`/ปิด → polling `/api/...` ทุก 15 วินาที เทียบ version แล้วค่อย refresh · `visibilitychange` hidden → ปิด channel + หยุด polling; visible → refresh ทันทีแล้วต่อใหม่ · เคารพ `prefers-reduced-motion` สำหรับไฮไลต์แถวที่เปลี่ยน
- Commit `feat(web): live updates with polling fallback and keepalive cron`

### T8: ตรวจในเบราว์เซอร์ + ตรวจทาน
- รัน dev แล้วตรวจด้วย built-in browser ที่ 390px และ 1280px: ทุกหน้า × ทุกประเภท, ชื่อยาว, ตกรอบ, ต้องตัดสิน, ลูกโทษ, ชนะบาย, ปรับแพ้, เลื่อน, empty states · แก้สกอร์ใน DB (ผ่านสคริปต์ service) แล้วดูหน้าอีกแท็บเปลี่ยนเอง · ปิด realtime แล้วดู polling · สกรีนช็อตเก็บที่ `docs/evidence/phase3/`
- impeccable detector บนไฟล์ที่เปลี่ยน + ผู้ตรวจอิสระทั้ง branch
