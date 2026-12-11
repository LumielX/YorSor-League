import type { Metadata, Viewport } from 'next';
import { Prompt } from 'next/font/google';
import './globals.css';

const prompt = Prompt({
  variable: '--font-prompt',
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'YorSor-League', template: '%s · YorSor-League' },
  description: 'อันดับและตารางแข่งกีฬาภายใน โรงเรียนหาดใหญ่วิทยาลัยสมบูรณ์กุลกันยา',
  icons: { icon: '/icon.png' },
};

export const viewport: Viewport = { themeColor: '#103d7a' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="th" className={prompt.variable}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
