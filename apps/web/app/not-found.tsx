import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-6 py-24 text-center">
      <p className="text-[48px] font-extrabold text-navy">404</p>
      <h1 className="mt-1 text-xl font-semibold text-navy-ink">ไม่พบหน้านี้</h1>
      <p className="mt-2 text-ink-2">ลิงก์อาจผิดหรือหน้านี้ถูกย้ายไปแล้ว</p>
      <Link href="/" className="mt-6 inline-flex h-12 items-center rounded-[10px] bg-navy px-6 font-semibold text-white">กลับหน้าแรก</Link>
    </main>
  );
}
