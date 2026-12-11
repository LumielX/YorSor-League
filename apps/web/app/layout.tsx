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
  // Link previews (LINE, Facebook, Discord). The image is app/opengraph-image.png.
  openGraph: {
    type: 'website',
    locale: 'th_TH',
    siteName: 'YorSor-League',
    title: 'YorSor-League',
    description: 'อันดับและตารางแข่งกีฬาภายใน โรงเรียนหาดใหญ่วิทยาลัยสมบูรณ์กุลกันยา',
  },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#103d7a' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="th" className={prompt.variable}>
      <body className="flex min-h-dvh flex-col">
        <div className="flex-1">{children}</div>
        <footer className="py-7 text-center text-[12px] text-ink-3">Created by Narawit Luekhajon</footer>
      </body>
    </html>
  );
}
