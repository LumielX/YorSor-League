import { MATCH_ERROR_MESSAGES, type MatchErrorCode } from '@yorsor/core';

const TRIGGER_MESSAGES: Record<string, string> = {
  team_has_matches: 'ทีมนี้มีแมตช์แล้ว ลบหรือย้ายไม่ได้ ใช้ "ตกรอบ" แทน',
  group_has_matches: 'สายนี้มีแมตช์แล้ว ลบไม่ได้',
  bracket_has_matches: 'สายแข่งนี้มีแมตช์แล้ว ลบหรือย่อขนาดไม่ได้',
  slot_invalid: 'ช่องสายแข่งไม่ถูกต้องหรือถูกใช้แล้ว',
  cannot_change_self: 'ลบหรือลดสิทธิ์ตัวเองไม่ได้',
  last_super_admin: 'ต้องมี super admin อย่างน้อย 1 คน',
  is_sample_locked: 'แก้ป้าย "ข้อมูลตัวอย่าง" จากหน้าเว็บไม่ได้',
  forbidden: 'เฉพาะ super admin เท่านั้น',
  invalid_scope: 'ไม่รู้จักประเภทการล้างข้อมูล',
};

/** An error whose message is already Thai and meant for the admin as-is. */
export class UserError extends Error {}

/** Any Supabase/Postgres/network error → one Thai sentence an admin at the courtside can act on. */
export function thaiError(err: unknown): string {
  if (err instanceof UserError) return err.message;
  const e = (err ?? {}) as { code?: string; message?: string; name?: string };
  const msg = e.message ?? '';
  if (err instanceof TypeError || /failed to fetch|load failed|network|aborted|timeout|^TypeError/i.test(msg)) return 'บันทึกไม่สำเร็จ เน็ตอาจหลุด ลองใหม่อีกครั้ง';
  if (e.code === 'P0001') {
    if (msg in TRIGGER_MESSAGES) return TRIGGER_MESSAGES[msg]!;
    if (msg in MATCH_ERROR_MESSAGES) return MATCH_ERROR_MESSAGES[msg as MatchErrorCode];
  }
  if (e.code === '23505') return 'ข้อมูลซ้ำกับที่มีอยู่แล้ว';
  if (e.code === '42501' || /row-level security/i.test(msg)) return 'ไม่มีสิทธิ์ทำรายการนี้';
  if (e.code === '23514') return 'ข้อมูลไม่ถูกต้องตามกติกา กรุณาตรวจอีกครั้ง';
  return `เกิดข้อผิดพลาด: ${msg || 'ไม่ทราบสาเหตุ'}`;
}

export function isSchoolEmail(email: string): boolean {
  return /^[^@\s]+@yorsor\.ac\.th$/i.test(email.trim());
}
