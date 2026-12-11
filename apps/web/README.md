# YorSor-League — เว็บสาธารณะ (`apps/web`)

หน้าโฮม / อันดับแยกสาย / ตารางแข่ง (โปรแกรม · ผลการแข่งขัน · รอบแพ้คัดออก) อ่านอย่างเดียว ไม่มีล็อกอิน

- รันในเครื่อง: ใส่ `NEXT_PUBLIC_SUPABASE_URL` และ `NEXT_PUBLIC_SUPABASE_ANON_KEY` ใน `apps/web/.env.local` (ดู `.env.example`) แล้ว `npm run dev -w @yorsor/web`
- อัปเดตสด: Supabase Realtime (ตาราง `division_versions`) · ถ้าเชื่อมไม่ได้จะดึงใหม่เองทุก 15 วินาที · ทดสอบโหมดสำรองได้ด้วย `?live=poll`
- `vercel.json` มี Cron เรียก `/api/keepalive` วันละครั้ง กัน Supabase แผนฟรีหยุดตัวเองเมื่อไม่มีคนใช้ ถ้าโปรเจกต์ถูกหยุดไปแล้ว ให้กด **Restore project** ใน Supabase Dashboard
- คู่มือเต็ม (ตั้งค่า, deploy, คู่มือแอดมิน) อยู่ที่ README หลักของ repo
