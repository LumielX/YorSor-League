import type { Metadata, Viewport } from 'next';
import { Prompt } from 'next/font/google';
import './globals.css';

const prompt = Prompt({ variable: '--font-prompt', subsets: ['thai', 'latin'], weight: ['400', '500', '600', '700', '800'], display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'หลังบ้าน · YorSor-League', template: '%s · หลังบ้าน YorSor-League' },
  robots: { index: false, follow: false },
  icons: { icon: '/icon.png' },
  // Link previews. The image is app/opengraph-image.png (proxy.ts lets it through without login).
  openGraph: {
    type: 'website',
    locale: 'th_TH',
    siteName: 'YorSor-League',
    title: 'หลังบ้าน YorSor-League',
    description: 'สำหรับแอดมินที่ได้รับอนุญาตเท่านั้น',
  },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#0e2244' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="th" className={prompt.variable}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
