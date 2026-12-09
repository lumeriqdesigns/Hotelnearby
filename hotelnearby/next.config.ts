import type { NextConfig } from 'next';
import { withSentryConfig } from '@sentry/nextjs';
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : undefined;
const supabaseHost = supabaseUrl?.hostname;
const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { remotePatterns: [...(supabaseHost ? [{ protocol: supabaseUrl?.protocol === 'http:' ? 'http' as const : 'https' as const, hostname: supabaseHost, pathname: '/storage/v1/object/public/**' }] : []), { protocol: 'https', hostname: 'images.unsplash.com' }] },
};
export default withSentryConfig(nextConfig, { silent: true, telemetry: false, widenClientFileUpload: false });
