# Phase 2: Database + Security Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ฐานข้อมูล Supabase ที่บังคับกติกาและสิทธิ์ทั้งหมดของ spec ไว้ที่ Postgres (RLS + constraint + trigger), มี audit log, สัญญาณ realtime, auth hook กันคนนอก, bucket โลโก้ และข้อมูลตัวอย่าง 120 ทีม — มีเทสต์ pgTAP ครบ

**Architecture:** ไฟล์ SQL ใน `supabase/migrations/` เป็นต้นฉบับ ใช้สคริปต์ Node (`pg`) apply ตามลำดับและจดไว้ในตาราง `private.schema_migrations` (ไม่ต้องใช้ Docker/Supabase CLI) · เทสต์ pgTAP ใน `supabase/tests/*.test.sql` รันผ่าน runner ที่ห่อทุกไฟล์ด้วย `BEGIN … ROLLBACK` · ฟังก์ชันภายในอยู่ใน schema `private` (ไม่ถูกเปิดผ่าน API)

**Tech Stack:** Supabase Postgres 15+, pgTAP, citext, Node 24 + `pg`, `@supabase/supabase-js` (seed เท่านั้น)

**Spec:** `docs/spec.md` ข้อ 6, 8, 11 · Roadmap: `docs/plans/00-roadmap.md` · Core types: `packages/core/src/types.ts` (Phase 1)

## Global Constraints
- ดู `00-roadmap.md` → Global Constraints
- ชื่อคอลัมน์ snake_case ที่ map ตรงกับ `Match`/`Team` ใน core: `kickoff_at↔kickoffAt`, `home_team_id↔homeTeamId`, `away_team_id↔awayTeamId`, `home_score`, `away_score`, `status`, `kind`, `forfeit_team_id`, `division_id` (ค่าเดียวกับ `DivisionId`)
- ค่าใน DB ต้องเท่ากับ union ใน core: status `scheduled|in_progress|finished|postponed`, kind `normal|bye|forfeit`
- ข้อความ error จาก trigger ใช้ `raise exception using errcode = 'P0001', message = '<code>'` โดย `<code>` ตรงกับ `MatchErrorCode` ของ core เมื่อมีตัวที่ตรงกัน (`draw_not_allowed`, `team_not_in_division`) หรือ `team_has_matches`, `last_super_admin`, `cannot_change_self`
- secret อยู่ใน `.env.local` เท่านั้น: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`

## Review Focus
1. ผู้ใช้ล็อกอินได้แต่ไม่อยู่ใน whitelist ยิง REST/Storage ตรง → ถูกปฏิเสธทุกการเขียน (Task 2.3 `outsider cannot write anything`, Task 2.5 `non-admin cannot upload logo`)
2. แอดมินแก้แมตช์ให้ทีมจากอีกประเภทมาแข่ง → ถูกปฏิเสธ (Task 2.4 `rejects team from another division`)
3. ชื่อทีมซ้ำที่ต่างกันแค่ช่องว่าง/ตัวพิมพ์ → ถูกปฏิเสธ (Task 2.2 `duplicate team name ignoring case and spaces`)
4. super admin ลบตัวเองจนไม่เหลือ super admin → ถูกปฏิเสธ (Task 2.4 `cannot remove last super admin`)
5. แก้สกอร์ย้อนหลัง → เวอร์ชันของประเภทนั้นเพิ่มขึ้น หน้าคนดูรู้ว่าต้องโหลดใหม่ และ log บันทึกค่าเก่า→ใหม่ (Task 2.4 `score edit bumps version and logs old/new`)

---

## File Structure

```
.env.example                          คีย์ทั้งหมด (ค่าว่าง) + คำอธิบาย
package.json                          + scripts db:migrate, db:test, db:seed, db:wipe-sample; devDeps pg, @supabase/supabase-js
scripts/db/migrate.mjs                apply migrations ที่ยังไม่เคยรัน ตามลำดับชื่อไฟล์
scripts/db/run-tests.mjs              รัน tests/*.test.sql แต่ละไฟล์ใน BEGIN…ROLLBACK, อ่าน TAP, exit 1 ถ้ามี "not ok"
scripts/db/seed-sample.mjs            ข้อมูลตัวอย่าง 120 ทีม + แมตช์ + โลโก้ SVG
scripts/db/wipe-sample.mjs            ลบเฉพาะข้อมูลที่ is_sample = true + ไฟล์ใน team-logos/sample/
supabase/migrations/0001_schema.sql
supabase/migrations/0002_access.sql
supabase/migrations/0003_triggers.sql
supabase/migrations/0004_auth_storage.sql
supabase/tests/_helpers.sql           ฟังก์ชันสลับบทบาท ใส่ไว้หน้าทุกไฟล์เทสต์
supabase/tests/schema.test.sql
supabase/tests/access.test.sql
supabase/tests/triggers.test.sql
supabase/tests/auth_storage.test.sql
```

---

### Task 2.1: โปรเจกต์ Supabase + migrate/test runner

**Files:**
- Create: `.env.example`, `scripts/db/migrate.mjs`, `scripts/db/run-tests.mjs`, `supabase/tests/_helpers.sql`, `supabase/tests/smoke.test.sql`
- Modify: root `package.json`

**Interfaces:**
- Produces: `npm run db:migrate` (= `node --env-file=.env.local scripts/db/migrate.mjs`), `npm run db:test` (= `node --env-file=.env.local scripts/db/run-tests.mjs`)
- Produces (`_helpers.sql`, สร้างเป็น `pg_temp` functions ทุกครั้ง):
  - `pg_temp.as_anon()` → `set local role anon; set local request.jwt.claims = '{"role":"anon"}'`
  - `pg_temp.as_user(email text)` → `set local role authenticated; set local request.jwt.claims` = `{"sub": <uuid>, "role":"authenticated", "email": email}`
  - `pg_temp.as_service()` → `reset role`

- [ ] **Step 1 (เจ้าของงาน หรือ Claude เมื่อได้รับอนุญาต):** สร้างโปรเจกต์ Supabase ชื่อ `yorsor-league` region Singapore (แผน Free) แล้วใส่ค่าใน `.env.local`: Project URL, anon key, service_role key, และ connection string แบบ **Session pooler** เป็น `SUPABASE_DB_URL`
- [ ] **Step 2:** เขียน `.env.example` (คีย์ทั้ง 4 ตัว ค่าว่าง พร้อมคอมเมนต์ว่าเอามาจากไหนใน Dashboard)
- [ ] **Step 3:** `migrate.mjs`: สร้าง `private.schema_migrations(filename text primary key, applied_at timestamptz default now())` ถ้ายังไม่มี → อ่าน `supabase/migrations/*.sql` เรียงชื่อ → ไฟล์ที่ยังไม่อยู่ในตาราง รันใน transaction ของตัวเองแล้ว insert ชื่อไฟล์ → พิมพ์ `applied <file>` / `up to date`
- [ ] **Step 4:** `run-tests.mjs`: ต่อ DB ครั้งเดียว, สำหรับไฟล์ `supabase/tests/*.test.sql` แต่ละไฟล์: `BEGIN` → รัน `_helpers.sql` → รันไฟล์เทสต์ (ไฟล์เริ่มด้วย `select plan(n);` จบด้วย `select * from finish();`) → เก็บทุกแถวที่ได้ → `ROLLBACK` · พิมพ์ผลแบบ TAP, นับ `not ok`, exit 1 ถ้า > 0 หรือ query error
- [ ] **Step 5:** `smoke.test.sql`: `select plan(1); select ok(true, 'db reachable'); select * from finish();` — ต้องมี `create extension if not exists pgtap with schema extensions;` อยู่ใน `0001_schema.sql` (Task 2.2) ดังนั้นตอนนี้ runner ให้รัน `create extension if not exists pgtap with schema extensions` ก่อนไฟล์แรกด้วย
- [ ] **Step 6:** รัน `npm run db:test` → `ok 1 - db reachable`, exit 0
- [ ] **Step 7: Commit** `chore(db): migration and pgTAP test runners without docker`

---

### Task 2.2: Schema

**Files:**
- Create: `supabase/migrations/0001_schema.sql`, `supabase/tests/schema.test.sql`

**Interfaces:**
- Produces (ตาราง ทั้งหมดใน `public` ยกเว้นระบุ):
  - `seasons(id uuid pk default gen_random_uuid(), name text unique not null, is_current boolean not null default false, created_at timestamptz default now())` + unique partial index `where is_current`
  - `divisions(id text pk, sport text not null, key text not null, label text not null, sort int not null)` — insert 5 แถวตาม core `DIVISIONS`
  - `points_rules(season_id uuid fk→seasons on delete cascade, division_id text fk→divisions, win int not null ≥0, draw int null ≥0, loss int not null ≥0, updated_at timestamptz default now(), pk(season_id, division_id))`
  - `teams(id uuid pk, season_id uuid fk, division_id text fk, name text not null check (char_length(btrim(name)) between 1 and 80), color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'), logo_path text not null, eliminated boolean not null default false, is_sample boolean not null default false, created_at, updated_at)` + unique index `(season_id, division_id, lower(btrim(name)))`
  - `matches(id uuid pk, season_id, division_id, number int not null check (number >= 1), kickoff_at timestamptz null, home_team_id uuid not null fk→teams on delete restrict, away_team_id uuid null fk→teams on delete restrict, home_score int null check ≥0, away_score int null check ≥0, status text not null check in 4 ค่า, kind text not null default 'normal' check in 3 ค่า, forfeit_team_id uuid null, is_sample boolean not null default false, created_at, updated_at, unique(season_id, division_id, number))` + check constraints ตาม core `validateMatch` (bye: ไม่มีทีมเยือน/สกอร์/forfeit และ status finished · forfeit: มีทีมเยือน, status finished, ไม่มีสกอร์, `forfeit_team_id in (home_team_id, away_team_id)` · normal: มีทีมเยือน, ไม่มี forfeit_team_id, finished ⇒ มีสกอร์ทั้งคู่ · `away_team_id <> home_team_id`)
  - `settings(id int pk default 1 check (id = 1), show_played boolean not null default true)`
  - `admins(email citext pk check (email ~* '^[^@]+@yorsor\.ac\.th$'), role text not null check in ('super_admin','admin'), added_by citext, added_at timestamptz default now())`
  - `audit_log(id bigint generated always as identity pk, at timestamptz default now(), actor_email text, table_name text not null, op text not null, row_id text, old_data jsonb, new_data jsonb)`
  - `division_versions(season_id uuid, division_id text, version bigint not null default 0, updated_at timestamptz default now(), pk(season_id, division_id))`
  - schema `private` (revoke usage จาก anon, authenticated)
- ข้อมูลเริ่มต้น: ฤดูกาล `2569` (is_current), `points_rules` 5 แถวตาม `DEFAULT_POINTS_RULES`, `settings` 1 แถว, `admins` = `narawit_lue2@yorsor.ac.th` role `super_admin`, `division_versions` 5 แถว

- [ ] **Step 1: Write failing tests** `schema.test.sql` (pgTAP, รันในฐานะ service)

```sql
select has_table('public','matches','matches exists');
select results_eq('select count(*)::int from divisions', array[5], 'five divisions');
select results_eq($$select win, draw, loss from points_rules pr join seasons s on s.id = pr.season_id where s.name='2569' and division_id='basketball-women'$$, $$values (1, null::int, 0)$$, 'basketball default rule');
select throws_ok($$insert into teams(...) values (..., 'ม.1/1 A', ...), (..., '  ม.1/1 a ', ...)$$, '23505', null, 'duplicate team name ignoring case and spaces');
select throws_ok(<team color 'red'>, '23514', null, 'invalid colour rejected');
select throws_ok(<bye with away team>, '23514', null, 'bye cannot have opponent');
select throws_ok(<normal finished without scores>, '23514', null, 'finished normal needs scores');
select throws_ok(<forfeit_team_id not in match>, '23514', null, 'forfeit team must be in match');
select throws_ok(<duplicate number same division>, '23505', null, 'match number unique per division');
select lives_ok(<same number other division>, 'same number allowed in other division');
select throws_ok($$insert into admins(email, role) values ('x@gmail.com','admin')$$, '23514', null, 'admin email must be yorsor');
select throws_ok(<second is_current season>, '23505', null, 'only one current season');
```

- [ ] **Step 2:** `npm run db:test` → FAIL (ตารางยังไม่มี)
- [ ] **Step 3:** เขียน `0001_schema.sql` (เริ่มด้วย `create extension if not exists citext; create extension if not exists pgtap with schema extensions;`) แล้ว `npm run db:migrate`
- [ ] **Step 4:** `npm run db:test` → PASS
- [ ] **Step 5: Commit** `feat(db): core schema with constraints and default data`

---

### Task 2.3: สิทธิ์ (RLS)

**Files:**
- Create: `supabase/migrations/0002_access.sql`, `supabase/tests/access.test.sql`

**Interfaces:**
- Produces:
  - `private.current_email() returns text` = `lower(coalesce(auth.jwt() ->> 'email', ''))`
  - `public.is_admin() returns boolean` security definer, stable, `set search_path = ''`: อีเมลลงท้าย `@yorsor.ac.th` **และ** มีใน `admins`
  - `public.is_super_admin() returns boolean` เหมือนกันแต่ role = `super_admin`
  - `public.my_role() returns text` (null ถ้าไม่ใช่แอดมิน) — grant execute ให้ authenticated เท่านั้น
- นโยบาย: เปิด RLS ทุกตาราง · `select` ให้ anon+authenticated: `seasons, divisions, points_rules, teams, matches, settings, division_versions` · เขียน (`insert/update/delete`) `teams, matches, points_rules, settings` เมื่อ `is_admin()` · เขียน `seasons` เมื่อ `is_super_admin()` · `admins` ทุกคำสั่งเมื่อ `is_super_admin()` · `audit_log` select เมื่อ `is_super_admin()` ไม่มีนโยบายเขียน · `divisions`, `division_versions` ไม่มีนโยบายเขียน

- [ ] **Step 1: Write failing tests** `access.test.sql`

```sql
-- anon
select pg_temp.as_anon(); select isnt_empty('select * from teams limit 1' /* หลัง insert ตัวอย่างด้วย service */, 'anon can read teams');
select throws_ok(<anon insert team>, '42501', null, 'anon cannot write');
select is_empty('select * from admins', 'anon cannot see admins');
-- outsider (อีเมลโรงเรียนแต่ไม่อยู่ whitelist) และอีเมลนอกโรงเรียน
select pg_temp.as_user('student99@yorsor.ac.th');
select throws_ok(<insert team>, '42501', null, 'outsider cannot write anything');
select results_eq('select count(*)::int from (update matches set home_score = 9 returning 1) x', array[0], 'outsider update touches nothing');
select pg_temp.as_user('someone@gmail.com'); select is(public.is_admin(), false, 'non-school email is never admin');
-- admin ทั่วไป
insert (service) admins('coach@yorsor.ac.th','admin'); select pg_temp.as_user('coach@yorsor.ac.th');
select lives_ok(<insert team + match>, 'admin can write teams and matches');
select throws_ok(<insert admins>, '42501', null, 'admin cannot manage admins');
select is_empty('select * from audit_log', 'admin cannot read audit log');
select throws_ok(<insert seasons>, '42501', null, 'admin cannot create seasons');
select is(public.my_role(), 'admin', 'my_role for admin');
-- super admin
select pg_temp.as_user('narawit_lue2@yorsor.ac.th');
select lives_ok(<insert admins 'new@yorsor.ac.th'>, 'super admin manages admins');
select is(public.is_super_admin(), true, 'super admin recognised');
```

- [ ] **Step 2:** รัน → FAIL · **Step 3:** เขียน migration แล้ว migrate · **Step 4:** รัน → PASS
- [ ] **Step 5: Commit** `feat(db): row level security with school-domain admin whitelist`

---

### Task 2.4: Trigger (กันข้อมูลผิด, log, สัญญาณ realtime)

**Files:**
- Create: `supabase/migrations/0003_triggers.sql`, `supabase/tests/triggers.test.sql`

**Interfaces:**
- Produces (trigger functions ทั้งหมดใน `private`, security definer, `search_path = ''`):
  - `private.touch_updated_at()` บน teams, matches, points_rules
  - `private.check_match_teams()` before insert/update on matches: ทีมเหย้า/เยือนต้อง `season_id` และ `division_id` เดียวกับแมตช์ → ไม่ใช่ `raise 'team_not_in_division'`
  - `private.check_match_draw()` before insert/update on matches: `kind='normal' and status='finished' and home_score = away_score` และ `points_rules.draw is null` → `raise 'draw_not_allowed'` · ตรวจเฉพาะตอน insert หรือเมื่อ `home_score/away_score/status/kind` เปลี่ยน (แมตช์เสมอเก่าที่ค้างจากตอนกติกายังมีเสมอ ต้องแก้เวลาได้ — เทสต์ `legacy draw can still be rescheduled`)
  - `private.guard_team_delete()` before delete on teams: มีแมตช์อ้างอิง → `raise 'team_has_matches'`
  - `private.guard_admins()` before update/delete on admins: ห้ามเหลือ super_admin เป็น 0 → `last_super_admin` · ห้ามลบ/ลดสิทธิ์อีเมลตัวเอง → `cannot_change_self`
  - `private.audit()` after insert/update/delete on teams, matches, points_rules, settings, admins, seasons → insert `audit_log(actor_email = private.current_email() หรือ 'system', table_name, op, row_id, old_data, new_data)`
  - `private.bump_division_version()` after insert/update/delete on matches, teams, points_rules → `version = version + 1, updated_at = now()` ของ (season, division) ทั้งค่าเก่าและใหม่ · on settings → bump ทุกประเภทของฤดูกาลปัจจุบัน
  - `alter publication supabase_realtime add table public.division_versions;`

- [ ] **Step 1: Write failing tests** `triggers.test.sql`

```sql
select throws_ok(<match with team from basketball-lower in futsal-lower>, 'P0001', 'team_not_in_division', 'rejects team from another division');
select throws_ok(<basketball normal finished 50-50>, 'P0001', 'draw_not_allowed', 'no draws in basketball');
select lives_ok(<futsal normal finished 2-2>, 'draws allowed in futsal');
select throws_ok(<delete team that has a match>, 'P0001', 'team_has_matches', 'team with matches cannot be deleted');
select lives_ok(<delete team without matches>, 'unused team can be deleted');
select throws_ok(<as narawit: delete own admins row>, 'P0001', 'cannot_change_self', 'super admin cannot remove self');
select throws_ok(<service: demote the only super admin>, 'P0001', 'last_super_admin', 'cannot remove last super admin');
-- score edit
select pg_temp.as_user('coach@yorsor.ac.th'); update matches set home_score = 5 where id = :m;
select ok((select version from division_versions where division_id='futsal-lower') > :v0, 'score edit bumps version and logs old/new');
select results_eq($$select actor_email, old_data->>'home_score', new_data->>'home_score' from audit_log where row_id = :m and op = 'UPDATE'$$, $$values ('coach@yorsor.ac.th', '1', '5')$$, 'audit has actor and old/new');
select ok(<points_rules update bumps that division only>, 'rule change bumps its division');
select ok(<settings update bumps all 5>, 'settings change bumps every division');
```

(ใช้ `\set`-free style: เก็บ id ด้วย `create temp table t as …` แล้วอ้าง `(select id from t)`)

- [ ] **Step 2:** รัน → FAIL · **Step 3:** เขียน migration แล้ว migrate · **Step 4:** รัน → PASS ทุกไฟล์เทสต์ (รวมของ Task 2.2–2.3)
- [ ] **Step 5: Commit** `feat(db): integrity triggers, audit log and realtime version signal`

---

### Task 2.5: Auth hook + bucket โลโก้

**Files:**
- Create: `supabase/migrations/0004_auth_storage.sql`, `supabase/tests/auth_storage.test.sql`

**Interfaces:**
- Produces:
  - `public.hook_before_user_created(event jsonb) returns jsonb` security definer: อีเมล `lower(event->'user'->>'email')` ไม่ลงท้าย `@yorsor.ac.th` หรือไม่อยู่ใน `admins` → คืน `{"error":{"http_code":403,"message":"ไม่มีสิทธิ์เข้าถึง"}}` นอกนั้นคืน `{}` · `grant execute … to supabase_auth_admin` และ `revoke … from public, anon, authenticated` · **เปิดใช้ hook ใน Dashboard → Authentication → Hooks → Before User Created** (เขียนขั้นตอนลง README ใน Phase 5)
  - bucket `team-logos`: public, `file_size_limit = 1048576`, `allowed_mime_types = {image/webp,image/png,image/jpeg,image/svg+xml}`
  - นโยบาย `storage.objects`: insert/update/delete เมื่อ `bucket_id = 'team-logos' and public.is_admin()` (อ่านได้ทุกคนเพราะ bucket เป็น public)

- [ ] **Step 1: Write failing tests**

```sql
select is(public.hook_before_user_created('{"user":{"email":"x@gmail.com"}}')->'error'->>'http_code', '403', 'hook rejects non-school email');
select is(public.hook_before_user_created('{"user":{"email":"student99@yorsor.ac.th"}}')->'error'->>'http_code', '403', 'hook rejects non-whitelisted school email');
select is(public.hook_before_user_created('{"user":{"email":"Narawit_Lue2@yorsor.ac.th"}}'), '{}'::jsonb, 'hook allows whitelisted admin, case-insensitive');
select pg_temp.as_user('student99@yorsor.ac.th');
select throws_ok($$insert into storage.objects(bucket_id, name) values ('team-logos','x.webp')$$, '42501', null, 'non-admin cannot upload logo');
select pg_temp.as_user('narawit_lue2@yorsor.ac.th');
select lives_ok($$insert into storage.objects(bucket_id, name) values ('team-logos','x.webp')$$, 'admin can upload logo');
select pg_temp.as_anon(); select throws_ok($$execute-as-anon hook call$$, '42501', null, 'anon cannot call auth hook');
```

- [ ] **Step 2:** รัน → FAIL · **Step 3:** migration + migrate · **Step 4:** รัน → PASS
- [ ] **Step 5: Commit** `feat(db): before-user-created hook and admin-only logo bucket`

---

### Task 2.6: ข้อมูลตัวอย่าง + ล้างข้อมูลตัวอย่าง

**Files:**
- Create: `scripts/db/seed-sample.mjs`, `scripts/db/wipe-sample.mjs`, `scripts/db/sample-data.mjs` (ชื่อทีม/สี/ตารางแมตช์แบบ deterministic)
- Modify: root `package.json` (`db:seed`, `db:wipe-sample`)

**Interfaces:**
- Consumes: ตารางจาก Task 2.2, bucket จาก Task 2.5, service role key
- Produces: `npm run db:seed` (ล้างตัวอย่างเก่าก่อนเสมอ แล้วสร้างใหม่ — รันซ้ำได้), `npm run db:wipe-sample`

ข้อมูลที่ต้องได้ (spec ข้อ 12–13) — ทุกแถวมี `is_sample = true`, โลโก้อยู่ที่ `team-logos/sample/<uuid>.svg` (วงกลมสีทีม + ตัวย่อ ทำจาก SVG string):
- 5 ประเภท × 24 ทีม = **120 ทีม** ชื่อสังเคราะห์รูปแบบ `ม.<ชั้น>/<ห้อง> <ฉายา>` (บาสหญิงใช้ ม.4–6) และมี **1 ทีมชื่อยาวมาก** (≥ 40 ตัวอักษร) ใน `futsal-lower`
- `futsal-lower`: 40 แมตช์ — finished ปกติ ≥ 20 (มีเสมอ ≥ 3), bye 2, forfeit 2, in_progress 1, postponed 2 (1 อันไม่มีเวลา), scheduled ที่เหลือกระจาย 3 วันถัดจากวันรัน, ทีมตกรอบ 2 ทีม
- `futsal-upper`, `basketball-lower`, `basketball-upper`: อย่างละ 20 แมตช์ผสมสถานะ (บาสไม่มีเสมอ)
- `basketball-women`: 24 ทีม **ไม่มีแมตช์เลย** (เคส "ยังไม่มีโปรแกรมการแข่งขัน")
- สุ่มด้วย seed คงที่ (mulberry32(2569)) เพื่อให้ผลเหมือนเดิมทุกครั้ง

- [ ] **Step 1:** เขียน `sample-data.mjs` + `seed-sample.mjs` + `wipe-sample.mjs`
- [ ] **Step 2:** รัน `npm run db:seed` แล้วตรวจด้วย SQL (ผ่าน `pg`):

```sql
select division_id, count(*) from teams where is_sample group by 1;            -- 5 แถว × 24
select count(*) from matches where is_sample and division_id='basketball-women'; -- 0
select kind, status, count(*) from matches where is_sample and division_id='futsal-lower' group by 1,2;
```

Expected: ตรงตามรายการด้านบน
- [ ] **Step 3:** รัน `npm run db:seed` ซ้ำ → จำนวนเท่าเดิม (ไม่ซ้อน) · รัน `npm run db:wipe-sample` → `select count(*) from teams where is_sample` = 0 และไฟล์ใน `team-logos/sample/` หมด แล้ว seed กลับ
- [ ] **Step 4:** รัน `npm run db:test` ทั้งหมดอีกรอบ → PASS (เทสต์ต้องไม่พึ่งข้อมูล seed)
- [ ] **Step 5: Commit** `feat(db): deterministic 120-team sample data with wipe script`

---

## จบ Phase 2 — เกณฑ์ผ่าน
- `npm run db:test` ผ่านทุกไฟล์ (แนบผล TAP) · `npm test` ของ Phase 1 ยังผ่าน
- ข้อ spec 8 ทุกข้อที่เป็นฝั่งฐานข้อมูลมีเทสต์
- ไม่มีคีย์ใดอยู่ใน git (`git grep -n "eyJ"` ไม่เจออะไร)
