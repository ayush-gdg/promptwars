import type { NextConfig } from 'next';

// Comma-separated hostnames allowed to use the dev server from other devices.
// Private LAN ranges are allowed by default so a phone on the same Wi-Fi works.
const devOrigins = [
  ...(process.env.ALLOWED_DEV_ORIGINS?.split(',')
    .map((value) => value.trim())
    .filter(Boolean) ?? []),
  '10.*.*.*',
  '192.168.*.*',
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: devOrigins,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
