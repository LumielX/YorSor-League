import { describe, expect, it } from 'vitest';
import { isSchoolEmail, thaiError } from '@/lib/errors';

describe('thaiError', () => {
  it('maps trigger codes raised by the database', () => {
    expect(thaiError({ code: 'P0001', message: 'team_has_matches' })).toBe('ทีมนี้มีแมตช์แล้ว ลบหรือย้ายไม่ได้ ใช้ "ตกรอบ" แทน');
    expect(thaiError({ code: 'P0001', message: 'draw_not_allowed' })).toBe('ประเภทนี้ไม่มีผลเสมอ กรุณาตรวจสกอร์อีกครั้ง');
    expect(thaiError({ code: 'P0001', message: 'team_not_in_group' })).toBe('ทีมรอบแบ่งสายต้องอยู่สายเดียวกัน');
    expect(thaiError({ code: 'P0001', message: 'last_super_admin' })).toBe('ต้องมี super admin อย่างน้อย 1 คน');
  });
  it('maps Postgres codes', () => {
    expect(thaiError({ code: '23505', message: 'duplicate key value violates unique constraint "teams_unique_name"' })).toBe('ข้อมูลซ้ำกับที่มีอยู่แล้ว');
    expect(thaiError({ code: '42501', message: 'new row violates row-level security policy' })).toBe('ไม่มีสิทธิ์ทำรายการนี้');
    expect(thaiError({ code: '23514', message: 'violates check constraint "matches_penalties"' })).toBe('ข้อมูลไม่ถูกต้องตามกติกา กรุณาตรวจอีกครั้ง');
  });
  it('network failures and unknown errors stay readable', () => {
    expect(thaiError(new TypeError('Failed to fetch'))).toBe('บันทึกไม่สำเร็จ เน็ตอาจหลุด ลองใหม่อีกครั้ง');
    expect(thaiError({ message: 'something odd' })).toBe('เกิดข้อผิดพลาด: something odd');
  });
});

describe('isSchoolEmail', () => {
  it('accepts only @yorsor.ac.th, any case, trimmed', () => {
    expect(isSchoolEmail(' Coach@YorSor.ac.th ')).toBe(true);
    expect(isSchoolEmail('coach@yorsor.ac.th.evil.com')).toBe(false);
    expect(isSchoolEmail('coach@gmail.com')).toBe(false);
    expect(isSchoolEmail('@yorsor.ac.th')).toBe(false);
  });
});
