import type { MetadataRoute } from 'next';
import { publicEnv } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/provider', '/api', '/login', '/register', '/forgot-password', '/reset-password', '/auth', '/preview', '/design'] }], sitemap: `${publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')}/sitemap.xml` };
}
