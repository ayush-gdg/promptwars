import { headers } from 'next/headers';
import type { MetadataRoute } from 'next';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headerList = await headers();
  const host =
    headerList.get('x-forwarded-host') ??
    headerList.get('host') ??
    'localhost:3000';
  const protocol = headerList.get('x-forwarded-proto') ?? 'https';
  const baseUrl = host.includes('.vercel.app')
    ? `${protocol}://${host}`
    : (process.env.NEXT_PUBLIC_SITE_URL ?? `${protocol}://${host}`);

  return {
    rules: [{ userAgent: '*', allow: '/' }],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
