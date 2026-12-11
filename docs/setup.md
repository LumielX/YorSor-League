# ติดตั้ง deploy และดูแลระบบ YorSor-League

สำหรับเจ้าของระบบและนักพัฒนา (คู่มือการใช้งานสำหรับแอดมินอยู่ที่ [admin-guide.md](admin-guide.md))

ทุกขั้นตอนที่ต้องใช้บัญชีหรือรหัสผ่าน ให้เจ้าของงานทำเองผ่านหน้าเว็บของแต่ละบริการ

| ส่วน | บริการ | ที่อยู่ปัจจุบัน |
|---|---|---|
| เว็บสาธารณะ (`apps/web`) | Vercel (แผนฟรี) | https://yorsor-league.vercel.app |
| เว็บแอดมิน (`apps/admin`) | Vercel (แผนฟรี) | https://yorsor-league-admin.vercel.app |
| ฐานข้อมูล + ล็อกอิน + ไฟล์โลโก้ | Supabase (แผนฟรี, สิงคโปร์) | โปรเจกต์ `nqqpljlhtomzhrkynpoa` |

---

## ก. Supabase (ฐานข้อมูล)

ตารางและสิทธิ์ทั้งหมดอยู่ใน `supabase/migrations` (รันด้วย `npm run db:migrate`)

**ถ้าต้องสร้างโปรเจกต์ใหม่** (เช่น ย้ายบัญชี): สร้างโปรเจกต์ที่ [supabase.com](https://supabase.com/dashboard) (แผน Free, region Singapore) →
กรอก `.env.local` ที่ root ตาม `.env.example` → รัน `npm run db:migrate` (สร้างตาราง สิทธิ์ และ super admin คนแรก) → ทำข้อ 1–5 ด้านล่าง
→ ถ้าต้องการข้อมูลตัวอย่าง รัน `npm run db:seed`

ใน [Supabase Dashboard](https://supabase.com/dashboard/project/nqqpljlhtomzhrkynpoa):

1. **Authentication → Hooks** → เปิด **Before User Created** → เลือกฟังก์ชัน `public.hook_before_user_created`
   (ด่านที่ไม่ให้อีเมลนอกรายชื่อแอดมินสร้างบัญชีได้)
2. **Authentication → Sign In / Providers**
   - **Email**: เปิดไว้ และเปิด **Confirm email** — ระบบนับเป็นแอดมินเฉพาะอีเมลที่ยืนยันแล้ว
3. **Authentication → Email Templates** → **Magic Link** และ **Confirm signup**: ใส่ `{{ .Token }}` ในเนื้อหา เช่น
   `รหัสเข้าสู่ระบบหลังบ้าน YorSor-League ของคุณคือ {{ .Token }}`
4. **ระบบส่งอีเมลของ Supabase แผนฟรีส่งได้เฉพาะอีเมลของสมาชิกในทีมโปรเจกต์ และไม่กี่ฉบับต่อชั่วโมง**
   ถ้าจะให้ครูใช้รหัส 6 หลักจริง ต้องตั้ง **Project Settings → Authentication → SMTP Settings** เป็นบริการส่งอีเมลของตัวเอง
   (เช่น Resend หรือ Gmail ของโรงเรียน) ถ้าใช้แต่ Google login ข้ามข้อนี้ได้
5. **Authentication → URL Configuration**
   - **Site URL**: `https://yorsor-league-admin.vercel.app`
   - **Redirect URLs**: `https://yorsor-league-admin.vercel.app/**` (และ `http://localhost:3001/**` ถ้ารันในเครื่อง)

## ข. Google login

1. [Google Cloud Console](https://console.cloud.google.com/) → สร้างโปรเจกต์ → **APIs & Services → OAuth consent screen**
   ชื่อแอป `YorSor-League`, อีเมลติดต่อ, scope แค่ `email` `profile` `openid` → Publish
   (ถ้าใช้ Google Workspace ของโรงเรียนสร้าง เลือก **Internal** ได้ จะจำกัดเฉพาะบัญชีโรงเรียน)
2. **Credentials → Create credentials → OAuth client ID** → Web application
   **Authorized redirect URIs**: `https://nqqpljlhtomzhrkynpoa.supabase.co/auth/v1/callback`
3. คัดลอก Client ID และ Client Secret → Supabase **Authentication → Sign In / Providers → Google** → เปิดแล้ววาง

## ค. Vercel (2 โปรเจกต์จาก repo เดียว)

ที่ [vercel.com/new](https://vercel.com/new) → Import `LumielX/YorSor-League` **สองครั้ง**:

| | เว็บสาธารณะ | เว็บแอดมิน |
|---|---|---|
| Root Directory | `apps/web` | `apps/admin` |
| Framework | Next.js (ปล่อยคำสั่ง build/install เป็นค่าเดิม) | Next.js |
| Environment Variables | `NEXT_PUBLIC_SUPABASE_URL`<br>`NEXT_PUBLIC_SUPABASE_ANON_KEY` | `NEXT_PUBLIC_SUPABASE_URL`<br>`NEXT_PUBLIC_SUPABASE_ANON_KEY`<br>`NEXT_PUBLIC_AUTH_MODE` |

**ค่าของ Environment Variables**

| ชื่อ | ค่า |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://nqqpljlhtomzhrkynpoa.supabase.co` พอดีแค่นี้ **ห้ามมี `/rest/v1/` ต่อท้าย** (หน้า Data API ของ Supabase แสดงแบบมี ต้องตัดออก ไม่งั้นเว็บขึ้น "โหลดข้อมูลไม่สำเร็จ") |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase **Project Settings → API Keys → Publishable key** (ขึ้นต้น `sb_publishable_`) **ห้ามใส่ Secret key เด็ดขาด** |
| `NEXT_PUBLIC_AUTH_MODE` | `google` (ปุ่ม Google อย่างเดียว) · `otp` (รหัสทางอีเมลอย่างเดียว) · `both` |

- ตั้งทุกตัวเป็นชนิด **Config / ไม่ sensitive** — ค่าที่ขึ้นต้น `NEXT_PUBLIC_` ถูกฝังในหน้าเว็บอยู่แล้ว Vercel จะไม่ยอมให้แก้ถ้าตั้งเป็น Secret (ถ้าเผลอตั้ง ต้องลบแล้วสร้างใหม่)
- แก้ค่าแล้วต้องกด **Redeploy** ค่าใหม่จึงมีผล
- **เปลี่ยนชื่อโดเมน**: Project → **Settings → Domains → Add Domain** ใส่ชื่อที่ลงท้าย `.vercel.app` แล้วอย่าลืมแก้ Supabase ข้อ ก.5 ให้ตรง

**ตั้งไว้ในโค้ดแล้ว ไม่ต้องทำเพิ่ม**
- `vercel.json` ของทั้งสองเว็บให้โค้ดฝั่งเซิร์ฟเวอร์รันที่สิงคโปร์ (`sin1`) ใกล้ฐานข้อมูล ถ้าไม่ตั้ง Vercel จะรันที่สหรัฐฯ และเว็บช้าลงหลายวินาที
- เว็บสาธารณะมี Cron เรียก `/api/keepalive` วันละครั้ง กัน Supabase แผนฟรีพักโปรเจกต์เมื่อไม่มีคนใช้ 7 วัน
- เว็บแอดมินตั้ง `noindex` ไว้ ไม่ขึ้นใน Google
- รูปพรีวิวเวลาแชร์ลิงก์อยู่ที่ `apps/*/app/opengraph-image.png`
- push ขึ้น `main` แล้วทั้งสองเว็บ deploy ใหม่เอง

## ง. งานดูแลระบบ

- **Supabase ถูกพัก (paused)** — เว็บขึ้น "โหลดข้อมูลไม่สำเร็จ" ให้เข้า Dashboard แล้วกด **Restore project** รอไม่กี่นาที
- **เพิ่มแอดมิน** — super admin เพิ่มที่เมนู **รายชื่อแอดมิน** (super admin คนแรก: `narawit_lue2@yorsor.ac.th`)
- **ฤดูกาลใหม่** — เมนู **ฤดูกาล** → สร้าง → ตั้งเป็นปัจจุบัน (ข้อมูลฤดูกาลเก่ายังอยู่)
- **ข้อมูลตัวอย่าง** — `npm run db:wipe-sample` ลบเฉพาะข้อมูลตัวอย่าง (ที่สร้างด้วย `npm run db:seed`) ข้อมูลที่แอดมินกรอกเองไม่ถูกลบ
- **ล้างข้อมูลทดสอบทั้งหมดก่อนใช้จริง** — ทำจากเว็บแอดมิน ดู [คู่มือแอดมิน ข้อ 15](admin-guide.md#15-งานของ-super-admin)

---

## รันในเครื่อง (สำหรับนักพัฒนา)

ต้องมี Node.js 24 ขึ้นไป

```powershell
npm install
```

สร้างไฟล์ env (ห้าม commit ไฟล์ `.env.local` ทุกไฟล์):

| ไฟล์ | คัดลอกจาก | ใช้กับ |
|---|---|---|
| `.env.local` | `.env.example` | สคริปต์ฐานข้อมูล (migrate / test / seed) |
| `apps/web/.env.local` | `apps/web/.env.example` | เว็บสาธารณะ |
| `apps/admin/.env.local` | `apps/admin/.env.example` | เว็บแอดมิน |

```powershell
npm run dev -w @yorsor/web
```

```powershell
npm run dev -w @yorsor/admin
```

เว็บสาธารณะ http://localhost:3000 · เว็บแอดมิน http://localhost:3001

| คำสั่ง | ทำอะไร |
|---|---|
| `npm test` | เทสต์ทั้งหมด (logic ตารางคะแนน/สายแข่ง, ฟังก์ชันของทั้งสองเว็บ) |
| `npm run typecheck` | ตรวจ TypeScript |
| `npm run db:migrate` | รัน migration ที่ยังไม่ได้รันใน `supabase/migrations` |
| `npm run db:test` | เทสต์ฐานข้อมูล / สิทธิ์ (pgTAP) — ทุกเทสต์ rollback ไม่ทิ้งข้อมูล แต่รันบนฐานข้อมูลจริงและล็อกแถวระหว่างรัน **ห้ามรันตอนกำลังแข่ง** |
| `npm run db:seed` | ใส่ข้อมูลตัวอย่าง 5 ประเภท × 24 ทีม |
| `npm run db:wipe-sample` | ลบข้อมูลตัวอย่างออก |

**dependency ของแต่ละเว็บต้องประกาศใน `package.json` ของเว็บนั้นเอง** — Vercel ติดตั้งเฉพาะ workspace ที่ตั้งเป็น Root Directory ของที่ประกาศไว้แค่ root จะหาไม่เจอตอน build

โครงสร้าง: `packages/core` (logic ตารางคะแนน สายแข่ง ตรวจแมตช์ — ไม่มี UI), `packages/ui` (โลโก้ทีม ป้าย สี), `apps/web`, `apps/admin`, `supabase/` (migration + เทสต์), `docs/` (spec, แผนงาน, คู่มือ, หลักฐานการทดสอบ)
