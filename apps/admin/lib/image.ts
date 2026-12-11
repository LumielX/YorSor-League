// Logo upload: centre-crop to a square, resize to 256×256 and encode as webp in the browser (spec §6.2).
import { UserError } from './errors';
const MAX_BYTES = 5 * 1024 * 1024;
export const LOGO_SIZE = 256;

export function checkImageFile(file: { type: string; size: number }): string | null {
  if (!/^image\/(png|jpe?g|webp|gif|heic|heif)$/i.test(file.type)) return 'กรุณาเลือกไฟล์รูป (jpg, png, webp)';
  if (file.size > MAX_BYTES) return 'ไฟล์ใหญ่เกิน 5 MB กรุณาเลือกรูปที่เล็กลง';
  return null;
}

export function cropBox(width: number, height: number): { sx: number; sy: number; size: number } {
  const size = Math.min(width, height);
  return { sx: Math.round((width - size) / 2), sy: Math.round((height - size) / 2), size };
}

export async function toLogoWebp(file: File): Promise<{ blob: Blob; ext: 'webp' | 'png' }> {
  const problem = checkImageFile(file);
  if (problem) throw new UserError(problem);
  const bitmap = await createImageBitmap(file).catch(() => { throw new UserError('อ่านไฟล์รูปนี้ไม่ได้ ลองรูป jpg หรือ png'); });
  const { sx, sy, size } = cropBox(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LOGO_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new UserError('เบราว์เซอร์นี้ย่อรูปไม่ได้');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, LOGO_SIZE, LOGO_SIZE);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.86));
  if (!blob) throw new UserError('แปลงรูปไม่สำเร็จ ลองรูปอื่น');
  // Safari cannot encode webp and silently returns png: keep the real type
  return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'png' };
}
