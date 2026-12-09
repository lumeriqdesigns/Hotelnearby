import 'server-only';
import { serverEnv } from '@/lib/env.server';
import { matchesCronSecret } from './cron-auth-core';

export function isAuthorizedCronRequest(request: Request): boolean {
  const authorization = request.headers.get('authorization');
  const supplied = authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : request.headers.get('x-cron-secret');
  return matchesCronSecret(supplied, serverEnv.CRON_SECRET);
}
