import type { MetadataRoute } from 'next';

const vercelUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : undefined;
const baseUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? vercelUrl ?? 'http://localhost:3000';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${baseUrl}/signup`, changeFrequency: 'monthly', priority: 1 },
    { url: `${baseUrl}/login`, changeFrequency: 'monthly', priority: 0.8 },
  ];
}
