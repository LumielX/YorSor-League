// Logo upload: centre-crop to a square, resize to 256×256 and encode as webp in the browser (spec §6.2).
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

export async function toLogoWebp(file: File): Promise<Blob> {
  const problem = checkImageFile(file);
  if (problem) throw new Error(problem);
  const bitmap = await createImageBitmap(file);
  const { sx, sy, size } = cropBox(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LOGO_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('เบราว์เซอร์นี้ย่อรูปไม่ได้');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, LOGO_SIZE, LOGO_SIZE);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.86));
  if (!blob) throw new Error('แปลงรูปไม่สำเร็จ ลองรูปอื่น');
  return blob;
}
