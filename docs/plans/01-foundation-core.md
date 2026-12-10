# Phase 1: Foundation + Core Logic Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** monorepo ที่รันเทสต์ได้ + `packages/core` ที่คำนวณตารางอันดับ ฟอร์ม การจัดกลุ่มแมตช์ วันที่ไทย และตรวจความถูกต้องของแมตช์ ตาม spec ข้อ 6–7 ทั้งหมด ผ่านเทสต์

**Architecture:** npm workspaces ที่ root · `packages/core` เป็น TypeScript ล้วน ไม่มี dependency runtime เป็น pure functions ที่รับข้อมูลแล้วคืนผลลัพธ์ เว็บทั้งสองจะ import ซอร์สตรงๆ (`transpilePackages` ใน Phase 3) · เทสต์ด้วย Vitest

**Tech Stack:** Node 24, npm 11 workspaces, TypeScript strict, Vitest

**Spec:** `docs/spec.md` (ข้อ 5, 6.3, 6.4, 7, 9.4) · Roadmap: `docs/plans/00-roadmap.md`

## Global Constraints
- ดู `00-roadmap.md` → Global Constraints (ใช้ทุก task)
- `packages/core` ห้ามมี dependency runtime และห้าม import อะไรจาก Node/DOM ที่ใช้ไม่ได้ทั้งใน browser และ server (ใช้ `Intl` ได้)
- ทุกฟังก์ชันเป็น pure: ห้ามอ่านเวลาปัจจุบันเอง ให้รับ `now` เป็นพารามิเตอร์
- ไฟล์ซอร์สใช้ LF (`.gitattributes`)

## Review Focus
1. แมตช์ `จบแล้ว` ที่ถูกแก้สกอร์หรือเปลี่ยนกติกาแต้ม → `computeStandings` คำนวณจากข้อมูลล่าสุดเสมอ ไม่มี state ค้าง (Task 1.4: `recomputes when rule changes`)
2. ทีมเสมอกัน 3 ทีมแบบวนกัน (A ชนะ B, B ชนะ C, C ชนะ A) → ได้อันดับร่วม ไม่ใช่สุ่ม (Task 1.4: `three-way circular tie shares rank`)
3. แมตช์ที่ไม่มีเวลา (`kickoffAt: null`) ปนกับที่มีเวลา → เรียงคงที่และไม่หาย (Task 1.6: `scheduled without kickoff goes to tbd group last`)
4. แมตช์อ้างถึงทีมที่ไม่อยู่ในรายการทีม → ไม่ crash ข้ามไป (Task 1.3: `ignores matches with unknown teams`)
5. กติกาไม่มีเสมอ แต่มีแมตช์จบเสมอค้างอยู่ → นับเป็นเสมอ 0 แต้ม และยังแสดงคอลัมน์เสมอ (Task 1.3 + Task 1.5)

---

## File Structure

```
package.json                 root, workspaces ["apps/*","packages/*"], scripts test/typecheck
tsconfig.base.json           strict TS settings ที่ทุก package extend
.gitattributes               * text=auto eol=lf
.editorconfig
packages/core/
  package.json               name "@yorsor/core", type module, exports "./src/index.ts"
  tsconfig.json
  vitest.config.ts
  src/index.ts               re-export ทุกอย่างด้านล่าง
  src/types.ts               ชนิดข้อมูลหลัก
  src/divisions.ts           กีฬา/ประเภท/ป้ายไทย/แต้มเริ่มต้น/parseSelection
  src/standings/stats.ts     computeStats (สะสมสถิติ)
  src/standings/rank.ts      rankRows + DEFAULT_TIEBREAKERS
  src/standings/form.ts      computeForm
  src/standings/index.ts     computeStandings, showDrawColumn
  src/matches/outcome.ts     matchOutcome
  src/matches/number.ts      nextMatchNumber
  src/matches/validate.ts    validateMatch + MATCH_ERROR_MESSAGES (ไทย)
  src/fixtures/group.ts      groupFixtures, homeSections
  src/format/thaiDate.ts     bangkokDateKey, formatThaiDate, formatTime
  test/helpers.ts            makeTeam, makeMatch, finished, bye, forfeit
  test/*.test.ts
```

---

### Task 1.1: Monorepo scaffold + Vitest ทำงาน

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `.gitattributes`, `.editorconfig`, `packages/core/package.json`, `packages/core/tsconfig.json`, `packages/core/vitest.config.ts`, `packages/core/src/index.ts`, `packages/core/test/smoke.test.ts`
- Modify: `.gitignore` (เพิ่ม `*.tsbuildinfo`)

**Interfaces:**
- Produces: คำสั่ง `npm test` (รันเทสต์ทุก workspace), `npm run typecheck`, package `@yorsor/core`

- [ ] **Step 1:** root `package.json`: `"private": true`, `"workspaces": ["apps/*","packages/*"]`, `"engines": {"node": ">=24"}`, scripts `"test": "npm run test --workspaces --if-present"`, `"typecheck": "npm run typecheck --workspaces --if-present"`
- [ ] **Step 2:** `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes: false`, `module: "ESNext"`, `moduleResolution: "Bundler"`, `target: "ES2022"`, `lib: ["ES2023","DOM"]`, `isolatedModules`, `skipLibCheck`
- [ ] **Step 3:** `packages/core/package.json`: name `@yorsor/core`, `"type": "module"`, `"exports": {".": "./src/index.ts"}`, scripts `"test": "vitest run"`, `"typecheck": "tsc --noEmit"`; devDependencies `vitest`, `typescript` (ติดตั้งด้วย `npm i -D -w @yorsor/core vitest typescript`)
- [ ] **Step 4: Write smoke test** `packages/core/test/smoke.test.ts`

```ts
import { CORE_VERSION } from '../src/index';
it('core loads', () => { expect(CORE_VERSION).toBe('0.1.0'); });
```

- [ ] **Step 5:** รัน `npm test` → FAIL (`CORE_VERSION` ยังไม่มี)
- [ ] **Step 6:** `src/index.ts` export `const CORE_VERSION = '0.1.0'`
- [ ] **Step 7:** รัน `npm test` → PASS 1 test, `npm run typecheck` → ไม่มี error
- [ ] **Step 8: Commit** `chore: scaffold npm workspaces and @yorsor/core with vitest`

---

### Task 1.2: Types + กีฬา/ประเภท

**Files:**
- Create: `packages/core/src/types.ts`, `packages/core/src/divisions.ts`, `packages/core/test/helpers.ts`, `packages/core/test/divisions.test.ts`
- Modify: `packages/core/src/index.ts` (re-export)

**Interfaces:**
- Produces (`types.ts`):

```ts
export type SportKey = 'futsal' | 'basketball';
export type DivisionKey = 'lower' | 'upper' | 'women';
export type DivisionId = 'futsal-lower' | 'futsal-upper' | 'basketball-lower' | 'basketball-upper' | 'basketball-women';
export type MatchStatus = 'scheduled' | 'in_progress' | 'finished' | 'postponed';
export type MatchKind = 'normal' | 'bye' | 'forfeit';
export interface PointsRule { win: number; draw: number | null; loss: number } // draw null = ไม่มีเสมอ
export interface Team { id: string; name: string; color: string; logoUrl: string | null; eliminated: boolean }
export interface Match {
  id: string; divisionId: DivisionId; number: number; kickoffAt: string | null; // ISO UTC
  homeTeamId: string; awayTeamId: string | null; homeScore: number | null; awayScore: number | null;
  status: MatchStatus; kind: MatchKind; forfeitTeamId: string | null;
}
export type Result = 'W' | 'D' | 'L';
export interface FormEntry { matchId: string; result: Result; bye: boolean; forfeit: boolean }
export interface StandingRow {
  teamId: string; rank: number | null; played: number; won: number; drawn: number; lost: number;
  goalsFor: number; goalsAgainst: number; goalDiff: number; points: number; form: FormEntry[]; eliminated: boolean;
}
```

- Produces (`divisions.ts`): `SPORTS: {key: SportKey; label: string}[]` (`ฟุตซอล`, `บาสเกตบอล`), `DIVISIONS: {id: DivisionId; sport: SportKey; key: DivisionKey; label: string}[]` ตามลำดับ spec ข้อ 5 (`ม.ต้น`, `ม.ปลาย`, `หญิง`), `divisionsOf(sport: SportKey): DivisionKey[]`, `toDivisionId(sport, key): DivisionId | null`, `parseSelection(sport?: string|null, div?: string|null): {sport: SportKey; div: DivisionKey; divisionId: DivisionId}`, `DEFAULT_POINTS_RULES: Record<DivisionId, PointsRule>`
- Produces (`test/helpers.ts`): `makeTeam(id: string, over?: Partial<Team>): Team`, `makeMatch(over: Partial<Match> & {homeTeamId: string}): Match` (ค่าเริ่ม: `divisionId 'futsal-lower'`, `status 'scheduled'`, `kind 'normal'`, nulls), `finished(n: number, home: string, hs: number, away: string, as: number, kickoffAt?: string): Match`, `bye(n: number, team: string): Match`, `forfeit(n: number, home: string, away: string, forfeitTeamId: string): Match`

- [ ] **Step 1: Write failing tests** `divisions.test.ts`

```ts
expect(divisionsOf('futsal')).toEqual(['lower', 'upper']);
expect(divisionsOf('basketball')).toEqual(['lower', 'upper', 'women']);
expect(toDivisionId('futsal', 'women')).toBeNull();
expect(parseSelection('basketball', 'women')).toEqual({ sport: 'basketball', div: 'women', divisionId: 'basketball-women' });
expect(parseSelection('futsal', 'women')).toEqual({ sport: 'futsal', div: 'lower', divisionId: 'futsal-lower' }); // ประเภทไม่มี → ตัวแรก
expect(parseSelection('golf', null)).toEqual({ sport: 'futsal', div: 'lower', divisionId: 'futsal-lower' });
expect(DEFAULT_POINTS_RULES['futsal-upper']).toEqual({ win: 2, draw: 1, loss: 0 });
expect(DEFAULT_POINTS_RULES['basketball-women']).toEqual({ win: 1, draw: null, loss: 0 });
expect(DIVISIONS.find(d => d.id === 'basketball-women')?.label).toBe('หญิง');
```

- [ ] **Step 2:** รัน `npm test -w @yorsor/core` → FAIL (module not found)
- [ ] **Step 3:** เขียน `types.ts`, `divisions.ts`, `helpers.ts` ตาม Interfaces แล้ว re-export จาก `index.ts`
- [ ] **Step 4:** รัน → PASS
- [ ] **Step 5: Commit** `feat(core): add domain types and sport/division catalogue`

---

### Task 1.3: สะสมสถิติ (`computeStats`)

**Files:**
- Create: `packages/core/src/standings/stats.ts`, `packages/core/test/stats.test.ts`

**Interfaces:**
- Consumes: `Team`, `Match`, `PointsRule`
- Produces: `computeStats(teams: Team[], matches: Match[], rule: PointsRule): Map<string, Omit<StandingRow, 'rank' | 'form'>>` — มีครบทุกทีมใน `teams` แม้ไม่เคยแข่ง

กติกา (spec 7.1, 6.3): นับเฉพาะ `status === 'finished'` · `normal`: เทียบสกอร์ → ชนะ/แพ้/เสมอ, บวก GF/GA · เสมอเมื่อ `rule.draw === null` นับ `drawn+1` แต่ได้ 0 แต้ม · `bye`: ทีม home `played+1, won+1, points+=rule.win` ไม่มี GF/GA · `forfeit`: ทีมที่ไม่ใช่ `forfeitTeamId` ได้ `played+1, won+1, points+=rule.win` ทีมที่โดนปรับ `played+1, lost+1, points+=0` ไม่มี GF/GA · แพ้ปกติได้ `rule.loss` · แมตช์ที่อ้างทีมนอก `teams` ข้ามไป

- [ ] **Step 1: Write failing tests** (ใช้ rule `R2 = {win:2, draw:1, loss:0}`, `R21 = {win:2, draw:null, loss:1}`)

```ts
it('counts only finished matches', ...)        // scheduled/in_progress/postponed ที่มีสกอร์ → played 0
it('win/draw/loss with goals', ...)            // A 3-1 B, A 2-2 C: A {played 2, won 1, drawn 1, goalsFor 5, goalsAgainst 3, goalDiff 2, points 3}
it('uses custom rule loss points', ...)        // R21, A 1-0 B → B.points === 1
it('bye counts as win without goals', ...)     // bye(1,'A') → A {played 1, won 1, goalsFor 0, goalsAgainst 0, points 2}
it('forfeit: winner gets win, loser 0 even when loss=1', ...) // R21, forfeit(1,'A','B','B') → A.points 2, B {played 1, lost 1, points 0, goalsFor 0}
it('draw under no-draw rule counts drawn with 0 points', ...) // {win:1, draw:null, loss:0}, A 2-2 B → A {drawn 1, points 0}
it('includes teams that never played', ...)   // team C → played 0, points 0
it('ignores matches with unknown teams', ...)  // finished(1,'A',1,'X',0) ไม่ throw, A.played 0
```

- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** implement `computeStats`
- [ ] **Step 4:** รัน → PASS 8 tests
- [ ] **Step 5: Commit** `feat(core): accumulate standings stats incl. bye and forfeit`

---

### Task 1.4: จัดอันดับ + ตัวตัดสิน + `computeStandings`

**Files:**
- Create: `packages/core/src/standings/rank.ts`, `packages/core/src/standings/index.ts`, `packages/core/test/rank.test.ts`
- Modify: `packages/core/src/index.ts`

**Interfaces:**
- Consumes: `computeStats` (Task 1.3), `computeForm` (Task 1.5 — ใน task นี้ให้ `form: []` ไปก่อน แล้ว Task 1.5 ต่อสายเข้า)
- Produces:

```ts
export type Tiebreaker = 'points' | 'goalDiff' | 'goalsFor' | 'headToHead';
export const DEFAULT_TIEBREAKERS: Tiebreaker[] = ['points', 'goalDiff', 'goalsFor', 'headToHead']; // [ชั่วคราว] spec 7.2 — แก้ที่บรรทัดเดียวนี้
export function rankRows(rows: StandingRow[], teams: Team[], matches: Match[], rule: PointsRule, tiebreakers?: Tiebreaker[]): StandingRow[];
export function computeStandings(teams: Team[], matches: Match[], rule: PointsRule, opts?: { tiebreakers?: Tiebreaker[] }): StandingRow[];
```

อัลกอริทึม (signature ไม่ได้กำหนด): แยกทีมไม่ตกรอบ/ตกรอบ แต่ละกลุ่มเรียงด้วยการ **แบ่งกลุ่มซ้อน**: `partition(group, keys)` — ใช้ key แรกคำนวณค่าของทุกทีมในกลุ่ม (สำหรับ `headToHead` = แต้มจาก mini-league เฉพาะแมตช์ `finished` แบบ `normal`/`forfeit` ระหว่างทีมใน *กลุ่มนั้น* ตามกติกาเดียวกัน), เรียงมาก→น้อย, แบ่งเป็นกลุ่มย่อยที่ค่าเท่ากัน แล้ว recurse ด้วย key ที่เหลือ · กลุ่มสุดท้ายที่มีหลายทีม = อันดับร่วม เรียงแสดงตามชื่อด้วย `a.name.localeCompare(b.name, 'th')` · เลขอันดับแบบ 1, 2, 2, 4 · ทีมตกรอบ `rank: null` ต่อท้ายตามลำดับเดียวกัน (spec 7.3)

- [ ] **Step 1: Write failing tests**

```ts
it('orders by points then goal diff then goals for', ...)
it('head-to-head breaks a two-way tie', ...)            // A,B เท่ากันทุกค่า, A ชนะ B → A rank 1, B rank 2
it('three-way circular tie shares rank', ...)           // A>B, B>C, C>A สกอร์ 1-0 ทั้งหมด → ranks [1,1,1], เรียงตามชื่อไทย
it('shared rank skips next number', ...)               // ranks เป็น [1,2,2,4]
it('eliminated teams go last with null rank', ...)     // ทีมตกรอบแต้มสูงสุดยังอยู่ท้าย rank null, eliminated true
it('respects custom tiebreaker order', ...)            // tiebreakers ['points','goalsFor'] ให้ผลต่างจากค่าเริ่ม
it('recomputes when rule changes', ...)                // ข้อมูลเดียวกัน R {3,1,0} vs {1,null,0} → ลำดับเปลี่ยนตามแต้ม
it('bye-only team ranks by points with zero goals', ...)
```

- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** implement `rankRows`, `computeStandings` (= `computeStats` → rows `form: []` → `rankRows`)
- [ ] **Step 4:** รัน → PASS
- [ ] **Step 5: Commit** `feat(core): rank standings with configurable tiebreakers and shared ranks`

---

### Task 1.5: ฟอร์ม 5 นัด + การแสดงคอลัมน์เสมอ

**Files:**
- Create: `packages/core/src/standings/form.ts`, `packages/core/test/form.test.ts`
- Modify: `packages/core/src/standings/index.ts` (ใส่ form เข้า `computeStandings`)

**Interfaces:**
- Produces: `computeForm(teamId: string, matches: Match[], limit = 5): FormEntry[]` — แมตช์ `finished` ของทีม เรียงเก่า→ใหม่ ด้วย `kickoffAt` (null ถือว่าเก่าสุด) แล้วตาม `number` · คืน `limit` อันล่าสุด (ล่าสุดอยู่ท้าย) · bye = `{result:'W', bye:true}` · forfeit = W/L และ `forfeit:true`
- Produces: `showDrawColumn(rule: PointsRule, rows: StandingRow[]): boolean` = `rule.draw !== null || rows.some(r => r.drawn > 0)`

- [ ] **Step 1: Write failing tests**

```ts
it('returns last five, newest last', ...)          // 7 แมตช์ → 5 อันท้าย, matchId ตรงลำดับ
it('marks bye and forfeit entries', ...)
it('orders null kickoff before dated matches then by number', ...)
it('computeStandings fills form', ...)
it('draw column hidden when rule has no draw and no draws exist', ...)  // false
it('draw column shown for legacy draws under no-draw rule', ...)       // true
```

- [ ] **Step 2:** รัน → FAIL · **Step 3:** implement · **Step 4:** รัน → PASS
- [ ] **Step 5: Commit** `feat(core): last-five form and draw column visibility`

---

### Task 1.6: ผลแมตช์ + จัดกลุ่มตารางแข่ง + วันที่ไทย

**Files:**
- Create: `packages/core/src/matches/outcome.ts`, `packages/core/src/fixtures/group.ts`, `packages/core/src/format/thaiDate.ts`, `packages/core/test/fixtures.test.ts`, `packages/core/test/thaiDate.test.ts`

**Interfaces:**
- Produces:

```ts
export type SideOutcome = 'win' | 'loss' | 'draw' | null;
export function matchOutcome(m: Match): { home: SideOutcome; away: SideOutcome }; // null เมื่อยังไม่ finished; bye → home 'win', away null; forfeit → ฝั่ง forfeitTeamId 'loss'
export function bangkokDateKey(iso: string): string;      // 'YYYY-MM-DD' ตามเวลา Asia/Bangkok
export function formatThaiDate(dateKey: string): string;  // '2026-12-11' → 'ศุกร์ 11 ธ.ค. 2569'
export function formatTime(iso: string): string;          // '2026-12-11T08:30:00Z' → '15:30'
export interface DateGroup { dateKey: string | null; matches: Match[] } // null = ยังไม่กำหนดวัน
export function groupFixtures(matches: Match[]): { inProgress: Match[]; upcoming: DateGroup[]; postponed: Match[]; results: DateGroup[] };
export function homeSections(matches: Match[], nowIso: string, latestLimit = 8): { dayKey: string | null; today: Match[]; latest: Match[] };
```

กติกา: `inProgress` เรียงตามเวลา · `upcoming` = `scheduled` จัดกลุ่มตามวัน เก่า→ใหม่ ในวันเรียงเวลาแล้วเลขนัด, ที่ไม่มีเวลาอยู่กลุ่ม `dateKey: null` ท้ายสุด · `postponed` เรียงตามเลขนัด · `results` = `finished` จัดกลุ่มตามวัน ใหม่→เก่า, ในวันเรียงเวลาใหม่→เก่า, ที่ไม่มีเวลา (เช่น ชนะบาย) อยู่กลุ่ม `null` ท้ายสุด · `homeSections.today` = `in_progress` ทั้งหมดก่อน ตามด้วย `scheduled` ของวันนี้ (ตาม `nowIso` เวลาไทย) ถ้าวันนี้ไม่มี `scheduled` ให้ใช้วันแข่งถัดไปที่ใกล้ที่สุด แล้ว `dayKey` = วันนั้น · `latest` = `finished` ใหม่สุด `latestLimit` อัน

- [ ] **Step 1: Write failing tests**

```ts
expect(formatThaiDate('2026-12-11')).toBe('ศุกร์ 11 ธ.ค. 2569');
expect(formatThaiDate('2026-12-14')).toBe('จันทร์ 14 ธ.ค. 2569');
expect(formatTime('2026-12-11T08:30:00Z')).toBe('15:30');
expect(bangkokDateKey('2026-12-11T17:30:00Z')).toBe('2026-12-12'); // ข้ามเที่ยงคืนไทย
it('outcome for win/draw/bye/forfeit/unfinished', ...)
it('in_progress first, scheduled grouped ascending', ...)
it('scheduled without kickoff goes to tbd group last', ...)
it('results grouped newest first, bye without time last', ...)
it('postponed separated and sorted by number', ...)
it('home today falls back to next match day', ...)   // now = 2026-12-11, แมตช์ถัดไป 2026-12-14 → dayKey '2026-12-14'
it('home today lists in_progress before scheduled', ...)
```

- [ ] **Step 2:** รัน → FAIL
- [ ] **Step 3:** implement — วันที่ใช้ `Intl.DateTimeFormat('th-TH-u-ca-buddhist', { timeZone: 'Asia/Bangkok', weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).formatToParts` แล้วประกอบเอง ตัดคำนำหน้า `วัน` ออกจาก weekday · `dateKey` แปลงกลับเป็นเวลาเที่ยงวันไทยก่อน format เพื่อกันวันเลื่อน
- [ ] **Step 4:** รัน → PASS
- [ ] **Step 5: Commit** `feat(core): match outcome, fixture grouping and Thai date formatting`

---

### Task 1.7: ตรวจแมตช์ + เลขนัดถัดไป

**Files:**
- Create: `packages/core/src/matches/number.ts`, `packages/core/src/matches/validate.ts`, `packages/core/test/validate.test.ts`

**Interfaces:**
- Produces:

```ts
export function nextMatchNumber(existing: number[]): number; // [] → 1, [1,2,5] → 6
export interface MatchInput {
  number: number; kickoffAt: string | null; homeTeamId: string; awayTeamId: string | null;
  homeScore: number | null; awayScore: number | null; status: MatchStatus; kind: MatchKind; forfeitTeamId: string | null;
}
export type MatchErrorCode =
  | 'number_invalid' | 'number_taken' | 'same_team' | 'team_not_in_division' | 'away_required'
  | 'bye_has_opponent' | 'forfeit_team_invalid' | 'score_required' | 'score_invalid' | 'draw_not_allowed' | 'kickoff_required';
export interface MatchContext { divisionTeamIds: ReadonlySet<string>; takenNumbers: readonly number[]; rule: PointsRule } // takenNumbers ไม่รวมแมตช์ที่กำลังแก้
export function validateMatch(input: MatchInput, ctx: MatchContext): MatchErrorCode[]; // [] = ผ่าน
export const MATCH_ERROR_MESSAGES: Record<MatchErrorCode, string>; // ข้อความไทย
```

กติกา: เลขนัดต้องเป็นจำนวนเต็ม ≥ 1 และไม่ซ้ำ · `normal`/`forfeit` ต้องมีทีมเยือน ต่างจากทีมเหย้า ทั้งคู่อยู่ในประเภท · `bye` ต้องไม่มีทีมเยือน และสถานะต้องเป็น `finished` · `forfeit` ต้องมี `forfeitTeamId` เป็นหนึ่งในสองทีม สถานะ `finished` และไม่มีสกอร์ · `normal` + `finished` ต้องมีสกอร์ทั้งคู่ · สกอร์ที่มีต้องเป็นจำนวนเต็ม ≥ 0 · `normal` + `finished` + สกอร์เท่า + `rule.draw === null` → `draw_not_allowed` · `scheduled`/`in_progress` ต้องมี `kickoffAt` (เลื่อน/บาย/ปรับแพ้ไม่ต้อง)

ข้อความไทย (บังคับใช้ตามนี้):
`number_invalid` "เลขนัดต้องเป็นตัวเลขตั้งแต่ 1 ขึ้นไป" · `number_taken` "เลขนัดนี้มีอยู่แล้วในประเภทนี้" · `same_team` "ทีมเดียวกันแข่งกันเองไม่ได้" · `team_not_in_division` "ไม่พบชื่อทีมนี้ในประเภทนี้ กรุณาเลือกจากรายการ" · `away_required` "กรุณาเลือกทีมที่ 2 หรือติ๊ก \"ชนะบาย\"" · `bye_has_opponent` "แมตช์ชนะบายมีได้ทีมเดียว" · `forfeit_team_invalid` "กรุณาเลือกทีมที่โดนปรับแพ้" · `score_required` "กรุณากรอกสกอร์ทั้งสองทีม" · `score_invalid` "สกอร์ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป" · `draw_not_allowed` "ประเภทนี้ไม่มีผลเสมอ กรุณาตรวจสกอร์อีกครั้ง" · `kickoff_required` "กรุณาใส่วันเวลาแข่ง"

- [ ] **Step 1: Write failing tests** — หนึ่งเทสต์ต่อ error code (11 เทสต์) + `valid normal match passes`, `valid bye passes`, `valid forfeit passes`, `nextMatchNumber` 2 กรณี, `every error code has a Thai message`
- [ ] **Step 2:** รัน → FAIL · **Step 3:** implement · **Step 4:** รัน `npm test` ทั้ง repo → PASS ทั้งหมด, `npm run typecheck` สะอาด
- [ ] **Step 5: Commit** `feat(core): match validation with Thai messages and next match number`

---

## จบ Phase 1 — เกณฑ์ผ่าน
- `npm test` ผ่านทุกเทสต์ (ประมาณ 60+), `npm run typecheck` ไม่มี error — แนบผลรันในรายงาน
- ทุกข้อใน spec 7.4 ที่เป็น logic ล้วน (ไม่ใช่สิทธิ์/ฐานข้อมูล) มีเทสต์
