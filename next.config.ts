import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Allow phones/other devices on the local network to hydrate the dev app.
  // Next.js blocks unknown dev origins by default.
  allowedDevOrigins: ['10.60.31.158', '10.*.*.*', '192.168.*.*'],
};

export default nextConfig;
