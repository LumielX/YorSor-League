import { describe, expect, it } from 'vitest';
import { checkImageFile, cropBox } from '@/lib/image';

describe('logo image helpers', () => {
  it('centre square crop for landscape, portrait and square images', () => {
    expect(cropBox(400, 200)).toEqual({ sx: 100, sy: 0, size: 200 });
    expect(cropBox(300, 900)).toEqual({ sx: 0, sy: 300, size: 300 });
    expect(cropBox(256, 256)).toEqual({ sx: 0, sy: 0, size: 256 });
  });
  it('accepts images up to 5 MB, rejects other files with Thai messages', () => {
    expect(checkImageFile({ type: 'image/png', size: 1_000 })).toBeNull();
    expect(checkImageFile({ type: 'image/png', size: 6 * 1024 * 1024 })).toBe('ไฟล์ใหญ่เกิน 5 MB กรุณาเลือกรูปที่เล็กลง');
    expect(checkImageFile({ type: 'application/pdf', size: 10 })).toBe('กรุณาเลือกไฟล์รูป (jpg, png, webp)');
  });
});
