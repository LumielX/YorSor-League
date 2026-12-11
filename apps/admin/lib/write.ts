import { UserError } from './errors';

type Res<T> = { data: T[] | null; error: unknown };

/** A write that touched no row (RLS refused it, or someone else deleted/changed the row) is a failure, not a success. */
export function ensureChanged<T>(res: Res<T>): T[] {
  if (res.error) throw res.error;
  if (!res.data?.length) throw new UserError('ไม่ได้บันทึก: ข้อมูลอาจถูกเปลี่ยน/ลบไปแล้ว หรือบัญชีนี้ไม่มีสิทธิ์แล้ว กรุณารีเฟรชหน้า');
  return res.data;
}
