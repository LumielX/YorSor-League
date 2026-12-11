# YorSor-League — แผนงานรวม (Roadmap)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement each phase plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** สร้าง YorSor-League ตาม `docs/spec.md` เป็น 2 เว็บ (สาธารณะ + แอดมิน) บน Supabase + Vercel แบบฟรี

**Architecture:** npm workspaces monorepo · `packages/core` = logic คิดแต้ม/จัดอันดับ/จัดกลุ่มแมตช์ (TypeScript ล้วน มีเทสต์) · `supabase/` = schema, RLS, trigger, เทสต์ pgTAP · `apps/web` = เว็บสาธารณะ Next.js อ่านอย่างเดียว · `apps/admin` = เว็บแอดมิน Next.js เขียนผ่าน supabase-js โดยให้ RLS เป็นตัวบังคับสิทธิ์ · `packages/ui` = คอมโพเนนต์และ design tokens ที่ใช้ร่วมกัน

**Tech Stack:** Node 24, npm workspaces, TypeScript (strict), Vitest, Next.js (App Router, เวอร์ชันล่าสุดตอนเริ่ม Phase 3), Tailwind CSS v4, @supabase/supabase-js v2 + @supabase/ssr, Supabase (Postgres + pgTAP, Auth, Storage, Realtime), Vercel Hobby

**Spec:** `docs/spec.md` (อนุมัติแล้ว) · **Product record:** `PRODUCT.md` · **Mockups (ทิศทางที่เลือก):** `design/mockups/index.html`

## สภาพเครื่องที่พบ (11 ธ.ค. 2569)
- มี Node v24.22.1, npm 11.19.1, corepack · **ไม่มี Docker, pnpm, Supabase CLI**
- ดังนั้น: ใช้ **npm workspaces** (ไม่ต้องติดตั้ง pnpm) และ **ไม่ใช้ Supabase local stack** — migration และเทสต์ฐานข้อมูลรันกับโปรเจกต์ Supabase จริงของเจ้าของงาน โดย **ทุกไฟล์เทสต์รันใน transaction แล้ว ROLLBACK** ข้อมูลจริงไม่เปลี่ยน
- ใช้โปรเจกต์ Supabase เดียว (แผนฟรีมีได้ 2 โปรเจกต์ที่ active) ระหว่างพัฒนาโหลดข้อมูลตัวอย่าง (seed) ได้ และมีสคริปต์ล้างข้อมูลตัวอย่างก่อนใช้จริง

## Global Constraints (ใช้กับทุก phase)
- ภาษา UI: ไทยล้วน ยกเว้น `YorSor-League` และ `Created by Narawit Luekhajon`
- เครดิตแสดง **ล่างสุดของทุกหน้าในเว็บสาธารณะ** ไม่มีลิงก์ (แก้ 11 ธ.ค. 2569 เดิมเฉพาะหน้าโฮม)
- สี: กรมท่า `#103D7A`, เหลือง `#EDCF55` · tokens อื่นตาม `design/mockups/base.css`
- ฟอนต์: Prompt (ผ่าน `next/font/google`)
- เขตเวลา `Asia/Bangkok` · วันที่แบบไทย พ.ศ. เช่น `ศุกร์ 12 ธ.ค. 2569` · เวลา 24 ชม. `15:30`
- คำสถานะ: `ยังไม่แข่ง` / `กำลังแข่ง` / `จบแล้ว` / `เลื่อน` — ห้ามใช้คำว่า LIVE
- กีฬา/ประเภท (คงที่): `futsal` → `lower` (ม.ต้น), `upper` (ม.ปลาย) · `basketball` → `lower`, `upper`, `women` (หญิง)
- แต้มเริ่มต้น: ฟุตซอล ชนะ 2 / เสมอ 1 / แพ้ 0 · บาส ชนะ 1 / แพ้ 0 / ไม่มีเสมอ
- ปรับแพ้: ฝั่งโดนปรับได้ **0 แต้มเสมอ** · ชนะบาย/ปรับแพ้ ไม่นับประตูได้-เสีย
- อีเมลแอดมินต้องลงท้าย `@yorsor.ac.th` · super admin เริ่มต้น `narawit_lue2@yorsor.ac.th`
- ห้าม commit secret: `.env*` ถูก ignore ยกเว้น `.env.example` · service role key ห้ามอยู่ในโค้ดฝั่ง browser และห้ามอยู่ใน `apps/web`
- Realtime แผนฟรี: 200 connections → fallback polling ทุก **15 วินาที** ผ่าน CDN cache · ตัดการเชื่อมต่อเมื่อแท็บซ่อน
- commit บ่อย ข้อความแบบ Conventional Commits ลงท้าย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` · push เมื่อจบแต่ละ phase ที่เจ้าของงานอนุมัติ

## Review Focus (ทั้งโปรเจกต์ — แต่ละข้อมีเทสต์อยู่ใน task เจ้าของ)
1. **ชื่อทีมยาวมาก / มีอีโมจิ / ช่องว่างหัวท้าย** → ไม่ทำให้ตารางหรือการ์ดพัง และเช็คชื่อซ้ำแบบตัดช่องว่างหัวท้ายและไม่สนตัวพิมพ์ (Phase 2 Task 2.2, Phase 3)
2. **แก้สกอร์แมตช์ที่ "จบแล้ว" ย้อนหลัง หรือเปลี่ยนกติกาแต้มกลางฤดูกาล** → ตารางคำนวณใหม่ถูกต้องทันที ไม่มีแต้มค้าง (Phase 1 Task 1.3, Phase 3 live update)
3. **แมตช์ที่ยังไม่มีเวลาแข่ง (เลื่อน) หรือเวลาซ้ำกัน** → เรียงลำดับคงที่ ไม่หายจากรายการ (Phase 1 Task 1.6)
4. **เน็ตหลุดระหว่างแอดมินกดบันทึกสกอร์** → ค่าที่กรอกไม่หาย แจ้งว่าบันทึกไม่สำเร็จ กดซ้ำได้ (Phase 4)
5. **ผู้ใช้ล็อกอินได้แต่ไม่อยู่ใน whitelist ยิง API ตรง** → เขียนอะไรไม่ได้เลย รวมถึงอัปโหลดไฟล์ (Phase 2 Task 2.3, 2.5)

---

## Phases

| Phase | แผนละเอียด | ส่งมอบ | ต้องใช้อะไรจากเจ้าของงาน |
|---|---|---|---|
| 1. Foundation + core logic | `01-foundation-core.md` | monorepo + `packages/core` ผ่านเทสต์ครบ (คิดแต้ม จัดอันดับ ชนะบาย ปรับแพ้ ตกรอบ ฟอร์ม เลขนัด จัดกลุ่มแมตช์ วันที่ไทย) | ไม่ต้อง |
| 2. Database + security | `02-database-security.md` | schema, RLS, trigger, audit log, auth hook, storage, seed ข้อมูลตัวอย่าง 120 ทีม — เทสต์ pgTAP ผ่าน | สร้างโปรเจกต์ Supabase (หรืออนุญาตให้ผมสร้างผ่าน connector) |
| 3. เว็บสาธารณะ | `03-public-web.md` (เขียนเมื่อ Phase 2 เสร็จ) | หน้าโฮม/อันดับ/ตารางแข่ง ตาม mockup, live update + polling fallback, cache, keepalive cron | ไม่ต้อง |
| 4. เว็บแอดมิน | `04-admin.md` (เขียนเมื่อ Phase 3 เสร็จ) | ล็อกอิน Google/OTP, ทีม, แมตช์, กรอกผลด่วน, กติกาแต้ม, ตั้งค่า, แอดมิน, log, ฤดูกาล | ตั้ง Google OAuth client (บอกขั้นตอน) |
| 5. ทดสอบจริง + ส่งงาน | `05-verify-ship.md` (เขียนเมื่อ Phase 4 เสร็จ) | ทดสอบเบราว์เซอร์ทุกกรณีใน spec ข้อ 12 พร้อมสกรีนช็อต, accessibility, README ไทย + คู่มือแอดมิน, deploy | deploy Vercel 2 โปรเจกต์ (บอกขั้นตอน) |

**ทำไม Phase 3–5 เขียนแผนละเอียดทีหลัง:** ทั้งสาม phase ขึ้นกับ API จริงของ Next.js/Supabase เวอร์ชันตอนนั้น และขึ้นกับชื่อตาราง/ฟังก์ชันที่ Phase 2 สร้างจริง การเขียนตอนนี้จะต้องเดาและต้องแก้ทีหลัง ขอบเขตของแต่ละ phase ล็อกไว้แล้วในตารางด้านล่าง แผนละเอียดที่เขียนทีหลังห้ามเพิ่มขอบเขตเกินนี้ ถ้าจำเป็นต้องเพิ่ม ต้องกลับมาถามเจ้าของงานก่อน

### ขอบเขต Phase 3 (เว็บสาธารณะ) — task ที่จะมี
1. Scaffold `apps/web` + Tailwind tokens จาก `design/mockups/base.css` + ฟอนต์ Prompt + `packages/ui` (TeamLogo, MatchCard, SportSelector, StatusBadge)
2. Data layer: ฟังก์ชันฝั่ง server `getDivisionView(sport, div)` / `getHomeView()` (อ่านด้วย anon key แล้วเรียก `packages/core`) + route handler `/api/division/[id]`, `/api/home` ที่มี `Cache-Control: public, s-maxage=10, stale-while-revalidate=20`
3. SportSelector ผูกกับ URL (`?sport=&div=&tab=`) ค่าเริ่มต้น futsal/lower
4. หน้าอันดับ (sticky คอลัมน์, เลื่อนแนวนอนบนมือถือ, อันดับ 1–3, ตกรอบ, ซ่อนคอลัมน์เสมอ/แข่ง, empty state)
5. หน้าตารางแข่ง (แท็บโปรแกรม/ผล, กลุ่มตามวัน, ทุกสถานะ, ชนะบาย, ปรับแพ้, เลื่อน)
6. หน้าโฮม (hero, วันนี้/ถัดไป, ผลล่าสุด, เครดิต) + หน้า 404
7. Live update hook: subscribe ตาราง `division_versions` → ดึง `/api/division/[id]?v=<version>` · polling 15 วิเมื่อ realtime ใช้ไม่ได้ · ตัดเมื่อแท็บซ่อน · Vercel Cron `/api/keepalive` วันละครั้ง

### ขอบเขต Phase 4 (แอดมิน) — task ที่จะมี
1. Scaffold `apps/admin` + auth (Google `hd=yorsor.ac.th`, OTP สำรองเปิดด้วย env `NEXT_PUBLIC_AUTH_MODE=google|otp|both`), middleware บังคับล็อกอิน, หน้า "ไม่มีสิทธิ์เข้าถึง", `noindex`
2. จัดการทีม (เพิ่ม/แก้/ลบ, อัปโหลดโลโก้ย่อเป็น webp 256×256 ฝั่ง browser, สี, สวิตช์ตกรอบ, ลบไม่ได้ถ้ามีแมตช์)
3. รายการแมตช์ + ฟอร์มเพิ่ม/แก้ (autocomplete ทีม, เลขนัดถัดไป, ชนะบาย, ปรับแพ้, validation จาก `packages/core`)
4. หน้ากรอกผลด่วน (+/−, เริ่มแข่ง, จบการแข่งขันพร้อมยืนยัน, เลื่อน, ไม่ทำค่าหายเมื่อบันทึกไม่สำเร็จ)
5. กติกาแต้ม (preset + กรอกเอง + เตือนกรณีมีแมตช์เสมออยู่แล้ว) + ตั้งค่าคอลัมน์ "แข่ง"
6. Super admin: whitelist แอดมิน, ดู log, ฤดูกาล

### ขอบเขต Phase 5 (ทดสอบ + ส่งงาน)
1. ทดสอบเบราว์เซอร์ตาม spec ข้อ 12 ทุกข้อ (มือถือ 375/390 + คอม 1280) พร้อมสกรีนช็อตใน `docs/evidence/`
2. Accessibility review + design finish review (impeccable)
3. README ไทย: คู่มือแอดมินภาษาง่ายมีภาพ + ส่วนตั้งค่าสำหรับเจ้าของงาน + `.env.example` + สคริปต์ล้างข้อมูลตัวอย่าง
4. ขั้นตอน deploy ให้เจ้าของงานทำ (Vercel 2 โปรเจกต์, Google OAuth, Supabase redirect URLs, auth hook)
