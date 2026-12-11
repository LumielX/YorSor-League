'use client';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-6 py-20 text-center">
      <h1 className="text-xl font-semibold text-navy-ink">โหลดข้อมูลไม่สำเร็จ</h1>
      <p className="mt-2 text-ink-2">อาจเป็นเพราะเน็ตหลุดหรือระบบกำลังยุ่ง ลองใหม่อีกครั้ง</p>
      <button type="button" onClick={reset} className="mt-6 h-12 rounded-[10px] bg-navy px-6 font-semibold text-white">
        ลองใหม่
      </button>
    </main>
  );
}
