import type { NextConfig } from 'next';

const cloudflare = process.env.DAYFLOW_STATIC_EXPORT === '1';
if (cloudflare) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url?.startsWith('https://') || !key?.startsWith('sb_publishable_')) {
    throw new Error('Cloudflare requires NEXT_PUBLIC_SUPABASE_URL and an sb_publishable_ key in NEXT_PUBLIC_SUPABASE_ANON_KEY.');
  }
}

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  // Hosted accounts use Supabase directly. Keep the Node-only route.ts out of the static export.
  ...(cloudflare ? { output: 'export', pageExtensions: ['tsx'] } : {
    async headers() {
      return [{
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      }];
    },
  }),
};

export default config;
