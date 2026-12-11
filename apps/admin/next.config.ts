import type { NextConfig } from 'next';

// Admin pages are per-user and always dynamic, so Cache Components stays off here.
const nextConfig: NextConfig = {
  transpilePackages: ['@yorsor/core', '@yorsor/ui'],
  async headers() {
    return [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }];
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
