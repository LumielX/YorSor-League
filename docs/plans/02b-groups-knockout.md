# Phase 2b: Group Stage + Knockout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ระบบคิดแต้มและฐานข้อมูลรองรับรูปแบบใหม่ (spec แก้ 11 ธ.ค. 2569): รอบแบ่งสาย → รอบแพ้คัดออก (สายแข่ง 4/8/16 + ชิงอันดับ 3), ลูกโทษ, เส้นเข้ารอบ, ตกรอบอัตโนมัติ + ค่าที่แอดมินบังคับ, ลำดับที่แอดมินเลือกเมื่ออันดับร่วมคร่อมเส้น

**Architecture:** ต่อยอด `packages/core` (pure functions) และเพิ่ม migration `0007` (+ แก้เทสต์ pgTAP ที่อิงค่าเดิม) ข้อมูลตัวอย่างสร้างใหม่ให้มีสายและสายแข่ง

**Spec:** `docs/spec.md` ข้อ 6.2, 6.3, 6.4, 6.4a, 6.4b, 7.1–7.4 · ก่อนหน้า: `01-foundation-core.md`, `02-database-security.md`

## Global Constraints
- ดู `00-roadmap.md` · แต้มเริ่มต้นใหม่: ทุกประเภท ชนะ 3 / เสมอ 1 / แพ้ 0 (บาสชั่วคราว)
- ค่า enum ต้องตรงกันระหว่าง core และ DB: stage `group|knockout`, round `r16|qf|sf|final|third`
- เลขช่องสายแข่ง ("คู่ที่ N"): รอบแรก 1…size/2 ต่อด้วยรอบถัดไปตามลำดับ, ชิงชนะเลิศ = size−1, ชิงอันดับ 3 = size (สายแข่ง 8: QF 1–4, SF 5–6, F 7, 3rd 8)
- ป้ายไทย: รอบ `r16` "รอบ 16 ทีม", `qf` "รอบ 8 ทีม", `sf` "รองชนะเลิศ", `final` "ชิงชนะเลิศ", `third` "ชิงอันดับ 3" · ช่องที่ยังไม่รู้ทีม "ผู้ชนะคู่ที่ N" / "ผู้แพ้คู่ที่ N"

## Review Focus
1. อันดับร่วมคร่อมเส้นเข้ารอบในสายที่แข่งครบ → ต้องตัดสิน, ห้ามตกรอบอัตโนมัติทีมที่ยังตัดสินไม่ได้ (Task B1 `crossing tie needs decision and blocks auto elimination`)
2. แอดมินเลือกลำดับแล้ว → ใช้แทนอันดับร่วม แต่ห้ามแซงทีมที่แต้มดีกว่า (Task B1 `manual order only reorders within tied block`)
3. แมตช์รอบแพ้คัดออกเสมอ + ลูกโทษ → ผู้ชนะถูกต้องทั้งในกรอบแมตช์, สายแข่ง, และการตกรอบ (Task B2)
4. แมตช์รอบแพ้คัดออกไม่ถูกนับเข้าตารางสาย (Task B1 `knockout matches never count in group table`)
5. ทีมจากสายอื่นมาแข่งรอบแบ่งสายด้วยกัน → ถูกปฏิเสธทั้ง core และ DB (Task B3, D1)

---

### Task B1: Core — ตารางแยกสาย, เข้ารอบ, ตกรอบอัตโนมัติ

**Files:** Modify `packages/core/src/types.ts`, `standings/stats.ts`, `standings/index.ts`, `test/helpers.ts` (+ เทสต์เดิมที่ใช้ `eliminated`) · Create `src/standings/groups.ts`, `test/groups.test.ts`

**Interfaces (Produces):**
```ts
// types.ts
export type Stage = 'group' | 'knockout';
export type KnockoutRound = 'r16' | 'qf' | 'sf' | 'final' | 'third';
export interface Team { id; name; color; logoUrl: string | null; groupId: string | null; eliminatedOverride: boolean | null }   // แทน eliminated
export interface Match { ...เดิม; homeTeamId: string | null; stage: Stage; groupId: string | null; round: KnockoutRound | null; slot: number | null;
  homePenalties: number | null; awayPenalties: number | null; homeLabel: string | null; awayLabel: string | null }
export interface Group { id: string; name: string; qualifiers: number; tiebreakOrder: string[] | null }
export interface StandingRow { ...เดิม; qualifies: boolean }
export interface GroupTable { group: Group; rows: StandingRow[]; played: number; total: number; complete: boolean; needsDecision: boolean; tiedTeamIds: string[] }
// standings/index.ts
computeStandings(teams, matches, rule, opts?: { tiebreakers?: Tiebreaker[]; eliminated?: ReadonlySet<string> }): StandingRow[]   // นับเฉพาะ stage 'group'
// standings/groups.ts
computeGroupTables(groups: Group[], teams: Team[], matches: Match[], rule: PointsRule, opts?): GroupTable[]
eliminatedTeams(groups: Group[], teams: Team[], matches: Match[], rule: PointsRule): Set<string>   // override ?? (สายจบแล้วไม่ติดเส้น || แพ้รอบแพ้คัดออก)
```
กติกา: ตารางสาย = ทีมที่ `groupId` ตรง + แมตช์ `stage==='group'` ที่ทั้งสองทีมอยู่ในสาย (บาย: ทีมเหย้าอยู่ในสาย) · `total` = แมตช์รอบแบ่งสายของสายนั้นทั้งหมด, `complete` = total > 0 และทุกนัด `finished` · จัดอันดับทุกทีมตามเดิม แล้วถ้า `tiebreakOrder` มี ให้เรียงทีมใน **บล็อกอันดับร่วมเดียวกัน** ตามลำดับนั้นและให้เลขอันดับต่อเนื่อง · `qualifies` = ตำแหน่ง < qualifiers และไม่มีอันดับร่วมคร่อมเส้นที่ยังไม่ตัดสิน · `needsDecision` = complete และมีบล็อกอันดับร่วมคร่อมเส้น (ตำแหน่ง qualifiers−1 กับ qualifiers อยู่บล็อกเดียวกัน) ที่ `tiebreakOrder` ไม่ได้ครอบคลุม · `tiedTeamIds` = ทีมในบล็อกนั้น · ตกรอบอัตโนมัติ (กลุ่ม) = complete และไม่ qualifies และไม่อยู่ใน tiedTeamIds · แถวที่ตกรอบ → rank null ไปท้ายตาราง (เดิม)

- [ ] **Step 1: Write failing tests** `groups.test.ts`: `separate table per group` · `knockout matches never count in group table` · `qualifies marks top N` · `complete only when every group match finished` · `crossing tie needs decision and blocks auto elimination` · `manual order resolves crossing tie` · `manual order only reorders within tied block` · `group finished eliminates non-qualifiers` · `override true/false beats auto` · `teams without a group are excluded`
- [ ] **Step 2:** แก้ helpers (`makeTeam` → `groupId: 'G', eliminatedOverride: null`; `makeMatch` ค่าเริ่ม stage 'group', round/slot/penalties/labels null, groupId null) และเทสต์เดิมที่ใช้ `eliminated` ให้ใช้ `opts.eliminated` → รัน → เทสต์ใหม่ FAIL, เทสต์เดิม PASS
- [ ] **Step 3:** implement → `npm test` PASS ทั้งหมด → **Commit** `feat(core): group tables with qualification line, manual tie order and auto elimination`

### Task B2: Core — สายแข่ง, ลูกโทษ, ป้ายช่อง, ตกรอบจากรอบแพ้คัดออก

**Files:** Create `src/knockout/bracket.ts`, `test/bracket.test.ts` · Modify `src/matches/outcome.ts`, `src/standings/groups.ts` (ใช้ใน `eliminatedTeams`)

**Interfaces (Produces):**
```ts
export type BracketSize = 4 | 8 | 16;
export interface SlotDef { slot: number; round: KnockoutRound; home: Feed | null; away: Feed | null } // Feed = { kind: 'winner' | 'loser'; slot: number }
export function bracketLayout(size: BracketSize): SlotDef[];
export const ROUND_LABELS: Record<KnockoutRound, string>;
export function knockoutWinner(m: Match): string | null;  // finished เท่านั้น; ใช้ลูกโทษเมื่อสกอร์เท่า; bye → ทีมที่มี; forfeit → อีกฝั่ง
export function knockoutLoser(m: Match): string | null;
export interface SideView { teamId: string | null; placeholder: string | null; score: number | null; penalties: number | null; outcome: SideOutcome }
export interface BracketMatchView { slot: number; round: KnockoutRound; match: Match | null; home: SideView; away: SideView }
export function buildBracket(size: BracketSize, matches: Match[]): { rounds: { round: KnockoutRound; label: string; matches: BracketMatchView[] }[]; third: BracketMatchView };
```
`matchOutcome` ใช้ลูกโทษตัดสินเมื่อสกอร์เท่า (แมตช์ knockout) · placeholder: รอบแรกใช้ `homeLabel/awayLabel` ของแมตช์ (ถ้าไม่มี → null), รอบถัดไป "ผู้ชนะคู่ที่ N" / ชิงอันดับ 3 "ผู้แพ้คู่ที่ N" — แสดงเฉพาะเมื่อยังไม่มีทีม · ตกรอบจากรอบแพ้คัดออก = ผู้แพ้ทุกรอบยกเว้น `sf`; ผู้แพ้ `sf` ตกรอบเมื่อนัด `third` จบแล้ว

- [ ] **Step 1: Write failing tests**: `layout for 8 has slots 1-8 with feeds` · `layout for 4 and 16` · `penalties decide a drawn knockout` · `winner for bye and forfeit` · `placeholders for later rounds and third place` · `first-round labels from match` · `known team replaces placeholder` · `knockout losers eliminated, semifinal losers only after third-place match`
- [ ] **Step 2–3:** RED → implement → `npm test` PASS → **Commit** `feat(core): knockout bracket layout, penalties and knockout elimination`

### Task B3: Core — ตรวจแมตช์ (สาย, รอบแพ้คัดออก, ลูกโทษ)

**Files:** Modify `src/matches/validate.ts`, `test/validate.test.ts`

**Interfaces:** `MatchInput` เพิ่ม `stage`, `round`, `slot`, `homePenalties`, `awayPenalties`, `homeTeamId: string | null` · `MatchContext` เพิ่ม `teamGroup: ReadonlyMap<string, string | null>`, `takenSlots: readonly number[]`, `bracketSize: BracketSize | null` · โค้ดใหม่ + ข้อความ:
`team_not_in_group` "ทีมรอบแบ่งสายต้องอยู่สายเดียวกัน" · `teams_required` "กรุณาเลือกทั้งสองทีมก่อนเริ่มแข่งหรือบันทึกผล" · `penalties_required` "รอบแพ้คัดออกเสมอไม่ได้ กรุณากรอกผลลูกโทษ" · `penalties_invalid` "ลูกโทษใช้ได้เฉพาะรอบแพ้คัดออกที่เสมอ และห้ามเท่ากัน" · `slot_invalid` "ช่องสายแข่งไม่ถูกต้องหรือถูกใช้แล้ว"
กติกา: draw_not_allowed ใช้เฉพาะ stage group · knockout + finished + normal + สกอร์เท่า → ต้องมีลูกโทษทั้งคู่และไม่เท่ากัน · ลูกโทษมีได้เฉพาะกรณีนั้น · knockout ทีมว่างได้เฉพาะสถานะ scheduled/postponed · knockout ต้องมี round + slot ที่ตรง `bracketLayout(bracketSize)` และไม่ซ้ำ

- [ ] RED (หนึ่งเทสต์ต่อโค้ดใหม่ + `valid knockout with penalties passes` + `knockout placeholder match passes`) → implement → PASS → **Commit** `feat(core): validate group membership, knockout slots and penalties`

### Task D1: DB — migration 0007 สาย/สายแข่ง/ลูกโทษ

**Files:** Create `supabase/migrations/0007_groups_knockout.sql`, `supabase/tests/groups_knockout.test.sql` · Modify `supabase/tests/schema.test.sql`, `triggers.test.sql` (ค่าแต้มเริ่มต้นเปลี่ยน → ตั้ง `draw = null` ในเทสต์เองเมื่อทดสอบ "ไม่มีเสมอ")

**Produces:**
- `groups(id uuid pk, season_id, division_id, name text 1–10 ตัว, qualifiers int ≥1 default 2, tiebreak_order uuid[] null, sort int default 0, is_sample bool, created_at, updated_at, unique(season_id, division_id, name))`
- `brackets(season_id, division_id, size int check in (4,8,16), is_sample bool, pk(season_id, division_id))`
- `teams`: + `group_id uuid null → groups on delete set null`, + `eliminated_override boolean null` (ย้ายค่า `eliminated=true` → `true`) แล้ว drop `eliminated`
- `matches`: + `stage text not null default 'group'`, `round text null`, `slot int null`, `home_penalties int null`, `away_penalties int null`, `home_label text null (≤40)`, `away_label text null (≤40)`; `home_team_id` nullable; unique `(season_id, division_id, slot) where stage='knockout'`; check constraints ให้ตรงกับ Task B3
- triggers: กลุ่มของทีมต้องอยู่ season/division เดียวกับสาย · แมตช์รอบแบ่งสายต้องมีทีมในสายเดียวกัน → `team_not_in_group` · `check_match_draw` เฉพาะ stage group · slot ≤ ขนาดสายแข่ง → `slot_invalid` · audit + version bump + lock_is_sample บน groups/brackets
- RLS: groups/brackets อ่านได้ทุกคน เขียนได้ admin
- แต้มเริ่มต้นใหม่: `update points_rules set win=3, draw=1, loss=0` (ฤดูกาลปัจจุบัน) + fallback ใน `init_season_versions`

- [ ] RED (`groups_knockout.test.sql`: `team group must match division` · `group match needs same group` · `penalties only on drawn knockout` · `drawn finished knockout requires penalties` · `knockout placeholder may have no teams while scheduled` · `slot unique and within bracket size` · `anon reads groups and brackets, outsider cannot write` · `defaults are 3/1/0`) → migration → `npm run db:test` PASS → **Commit** `feat(db): groups, knockout brackets and penalties`

### Task D2: ข้อมูลตัวอย่างใหม่

**Files:** Modify `scripts/db/sample-data.mjs`, `seed-sample.mjs`, `wipe-sample.mjs`
- `futsal-lower` 24 ทีม 8 สาย × 3 (เข้ารอบ 2) แข่งครบทุกสาย, 1 สายมีอันดับร่วมคร่อมเส้น (ยังไม่ตัดสิน), สายแข่ง 16 ทีม: รอบ 16 แข่งครบ (มีลูกโทษ 1 คู่, ชนะบาย 0), รอบ 8 ทีม แข่ง 2 คู่ + กำลังแข่ง 1 คู่, ที่เหลือเป็นช่องว่าง/ป้าย
- `futsal-upper` 24 ทีม 6 สาย × 4 กำลังแข่งรอบแบ่งสาย (มีเลื่อน, ปรับแพ้), ยังไม่มีสายแข่ง
- `basketball-lower` 24 ทีม 4 สาย × 6 แข่งไปครึ่งหนึ่ง · `basketball-upper` 24 ทีม 8 สาย × 3 + สายแข่ง 8 ทีมที่ยังเป็นป้ายทั้งหมด ("ที่ 1 สาย A" …)
- `basketball-women` 24 ทีม **ยังไม่จัดสาย** ไม่มีแมตช์
- ยังมี 1 ทีมชื่อยาวมาก, ชนะบาย 1 นัดในรอบแบ่งสาย, เสมอหลายนัด
- [ ] เขียน → `npm run db:seed` ×2 (ไม่ซ้อน) → `db:wipe-sample` (ลบหมดรวม groups/brackets) → seed กลับ → ตรวจจำนวนด้วย SQL → `npm run db:test` PASS → **Commit** `feat(db): sample data with groups and knockout brackets`
