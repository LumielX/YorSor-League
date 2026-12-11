# Phase 4: Admin Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** เว็บแอดมิน `apps/admin` (deploy แยก, `noindex`, ต้องล็อกอินทุกหน้า) ให้แอดมินจัดการทีม สาย แมตช์ สายแข่ง กรอกผลข้างสนาม กติกาแต้ม การตั้งค่า และให้ super admin จัดการ whitelist, ดู log, ฤดูกาล — ใช้ง่ายบนมือถือ

**Architecture:** Next.js 16 (ปิด Cache Components เพราะทุกหน้าเป็นข้อมูลเฉพาะผู้ใช้) + `@supabase/ssr` (cookie session) · `proxy.ts` รีเฟรช session และส่งคนที่ยังไม่ล็อกอินไป `/login` · layout ฝั่ง server เช็ค `my_role()` ทุกคำขอ (null → `/no-access`) · การอ่านทำใน Server Components, การเขียนทำจาก Client Components ผ่าน supabase-js ด้วย session ของผู้ใช้ (RLS คือด่านจริง) · ตรวจข้อมูลด้วย `validateMatch` ของ core ก่อนส่ง และแปลง error code จาก DB เป็นข้อความไทย · คอมโพเนนต์ร่วม (TeamLogo, Badge, icons, tokens) ย้ายไป `packages/ui`

**Tech Stack:** Next.js 16.5, React 19.3, Tailwind 4.3, `@supabase/ssr` 0.12, `@supabase/supabase-js` 2.120, Vitest

**Spec:** `docs/spec.md` ข้อ 6, 6.4a, 6.4b, 7.2 (ข้อ 6), 8, 10, 11 (OTP สำรอง) · Mockup: `design/mockups/admin.html`

## Global Constraints
- ดู `00-roadmap.md` · ไม่มีเครดิตในเว็บแอดมิน · ไม่มี service role key ในแอดมิน (ใช้ session ของผู้ใช้เท่านั้น)
- ล็อกอิน: `NEXT_PUBLIC_AUTH_MODE=google|otp|both` (ค่าเริ่มต้น `both`) · Google ส่ง `hd=yorsor.ac.th` · OTP ส่งเฉพาะอีเมลที่ลงท้าย `@yorsor.ac.th` (hook ฝั่ง DB บล็อกคนนอก whitelist อีกชั้น)
- ทุกปุ่มกดได้ ≥ 44px · ทุกการบันทึกแสดงผลชัดเจน (สำเร็จ/ผิดพลาด) และไม่ล้างค่าที่กรอกเมื่อบันทึกไม่สำเร็จ
- error code จาก DB → ไทย: ใช้ `MATCH_ERROR_MESSAGES` + `team_has_matches` "ทีมนี้มีแมตช์แล้ว ลบหรือย้ายไม่ได้ ใช้ \"ตกรอบ\" แทน", `group_has_matches` "สายนี้มีแมตช์แล้ว ลบไม่ได้", `bracket_has_matches`/`slot_invalid` "ช่องสายแข่งไม่ถูกต้องหรือถูกใช้แล้ว", `cannot_change_self` "ลบหรือลดสิทธิ์ตัวเองไม่ได้", `last_super_admin` "ต้องมี super admin อย่างน้อย 1 คน", `is_sample_locked`, unique violation (23505) "ข้อมูลซ้ำกับที่มีอยู่แล้ว", RLS (42501) "ไม่มีสิทธิ์ทำรายการนี้"

## Review Focus
1. คนล็อกอินได้แต่ไม่อยู่ whitelist → เห็นแค่ `/no-access` ทุก URL (A2)
2. เน็ตหลุดตอนกดบันทึกสกอร์ → ค่าบนจอไม่หาย แจ้ง "บันทึกไม่สำเร็จ" กดซ้ำได้ (A4)
3. แอดมิน 2 คนกรอกแมตช์เดียวกันพร้อมกัน → หน้าแสดงค่าล่าสุดจาก DB หลังบันทึก ไม่ทับกันเงียบๆ (A4: บันทึกเฉพาะช่องที่เปลี่ยน + อ่านกลับ)
4. อัปโหลดรูปใหญ่/ไม่ใช่รูป → ย่อเป็น webp 256 หรือแจ้งเตือนไทย (A5)
5. แอดมินแก้กติกาแต้มเป็นไม่มีเสมอขณะมีแมตช์เสมออยู่ → เตือนก่อนบันทึก (A6)

---

### A1: Scaffold `apps/admin` + `packages/ui`
- ย้าย `TeamLogo`, `Badge`, `icons`, tokens (`theme.css`) ไป `packages/ui` และให้ `apps/web` import จากที่ใหม่ (web ต้องยังผ่าน build/tests)
- `apps/admin`: Next 16 (ไม่เปิด cacheComponents), Prompt font, `robots: noindex` + header `X-Robots-Tag: noindex`, `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_AUTH_MODE`)
- ✔ build ทั้ง 2 เว็บผ่าน · Commit

### A2: Auth + ประตูสิทธิ์
- `lib/supabase/{server,browser}.ts` (`@supabase/ssr`), `proxy.ts` (refresh session, ไม่ล็อกอิน → `/login?next=`), `app/login/page.tsx` (Google + OTP 2 ขั้น), `app/auth/callback/route.ts` (exchange code), `app/no-access/page.tsx` (+ ออกจากระบบ), `app/(admin)/layout.tsx` (getUser + `my_role` → redirect), เมนูล่าง/ข้าง, ปุ่มออกจากระบบ
- Pure + tested: `lib/errors.ts` `thaiError(err): string` (โค้ดข้างบน), `isSchoolEmail(email)`
- ✔ เทสต์ errors/email · ไม่มี session → ทุกหน้าไป /login · Commit

### A3: แมตช์ (รายการ + ฟอร์ม)
- `/matches?div=` รายการแยก "กำลังแข่ง / ยังไม่แข่ง / เลื่อน / จบแล้ว" + ตัวกรองรอบ, ปุ่มเพิ่ม · `/matches/new`, `/matches/[id]/edit` ด้วย `MatchForm` (client): ประเภท, รอบ (สาย/แพ้คัดออก + ช่อง), นัดที่ (เติม `nextMatchNumber`), วันเวลา, ทีม A/B (ค้นหาจากทีมในประเภท/สาย), ชนะบาย, ปรับแพ้ + ฝั่ง, สกอร์/ลูกโทษ/สถานะ, ป้ายช่อง (รอบแรก) · ตรวจด้วย `validateMatch` ก่อนส่ง · ลบพร้อมยืนยัน
- Pure + tested: `lib/matchForm.ts` `toInput(form) → MatchInput`, `toRow(input) → DB row`, `contextFor(teams, groups, matches, rule, bracket, editingId) → MatchContext`
- Commit

### A4: กรอกผลด่วน `/matches/[id]`
- ตาม mockup: +/− ใหญ่ (และลูกโทษเมื่อรอบแพ้คัดออกเสมอ), "เริ่มแข่ง" (→ in_progress, สกอร์ 0–0), บันทึกอัตโนมัติหลังกดทุกครั้ง (debounce 600 ms) พร้อมสถานะ "บันทึกแล้ว HH:MM:SS" / "บันทึกไม่สำเร็จ — แตะเพื่อลองใหม่", "จบการแข่งขัน" (ยืนยันพร้อมสรุปผล, ตรวจด้วย core), "เลื่อน", ลิงก์แก้ไขเต็ม · อ่านค่าจาก DB หลังบันทึกทุกครั้ง
- Commit

### A5: ทีม / สาย / สายแข่ง
- `/teams?div=`: รายการ + เพิ่ม/แก้ (ชื่อ, สี, สาย, โลโก้) + บังคับตกรอบ (อัตโนมัติ/ตกรอบ/ไม่ตกรอบ) + ลบ (ยืนยัน, แปลข้อความ `team_has_matches`) · โลโก้: `lib/image.ts` ย่อ/ครอปเป็นสี่เหลี่ยม 256×256 webp บน canvas, ไฟล์ > 5 MB หรือไม่ใช่รูป → เตือน, อัปโหลด `team-logos/<season>/<uuid>.webp`
- `/groups?div=`: เพิ่ม/แก้/ลบสาย (ชื่อ, จำนวนเข้ารอบ, ลำดับ) + แสดงตารางย่อจาก core; สายที่ `needsDecision` มีกล่อง "อันดับเท่ากัน ต้องตัดสิน" ให้เรียงทีมที่เสมอด้วยปุ่มขึ้น/ลง แล้วบันทึก `tiebreak_order`
- `/bracket?div=`: เลือก/เปลี่ยนขนาด (4/8/16), แสดงทุกช่องตาม `bracketLayout` พร้อมปุ่ม "สร้างแมตช์ช่องนี้" / "แก้ไข" (ไปฟอร์มแมตช์ที่ตั้ง stage/round/slot ไว้แล้ว)
- Commit

### A6: กติกาแต้ม + ตั้งค่า
- `/rules`: 5 ประเภท ตัวเลือกสำเร็จรูป (3/1/0, 2/1/0, 2/–/1, 1/–/0) + กรอกเอง + "ไม่มีเสมอ" · เตือนเมื่อจะปิดเสมอแต่มีแมตช์เสมอแล้ว · `/settings`: สวิตช์คอลัมน์ "แข่ง"
- Commit

### A7: Super admin
- `/admins`: รายการ + เพิ่ม (ต้อง `@yorsor.ac.th`) + เปลี่ยนบทบาท + ลบ (ยืนยัน) · `/log`: 100 รายการล่าสุด กรองตามตาราง/อีเมล, แสดงค่าเดิม→ใหม่ของฟิลด์ที่เปลี่ยน · `/seasons`: สร้างฤดูกาล, ตั้งเป็นปัจจุบัน (ยืนยัน)
- เมนูเหล่านี้แสดงเฉพาะ super admin (และ RLS บังคับอยู่แล้ว)
- Commit

### A8: ทดสอบจริง + ตรวจทาน
- ทดสอบในเบราว์เซอร์ด้วยบัญชีทดสอบ (ต้องได้รับอนุญาตจากเจ้าของงานก่อนสร้าง) ที่ 390px: เพิ่มทีม+โลโก้, จัดสาย, เพิ่มแมตช์, กรอกผลด่วน (เว็บสาธารณะอีกแท็บเปลี่ยนเอง), ลูกโทษ, ชนะบาย, ปรับแพ้, ตัดสินอันดับเท่ากัน, สายแข่ง, กติกาแต้ม, ตั้งค่า, super admin · คนนอก whitelist → `/no-access`
- สกรีนช็อต `docs/evidence/phase4/` · detector · ผู้ตรวจอิสระ
