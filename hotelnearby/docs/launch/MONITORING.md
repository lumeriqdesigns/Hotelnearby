# Launch monitoring configuration

## Application errors

| Tool | Configuration |
|------|----------------|
| Sentry (optional) | Set `SENTRY_DSN`; confirm events from production only |
| Vercel logs | Enable log drain if required by ops policy |
| Next.js instrumentation | `src/instrumentation.ts` loads only on Node runtime |

## Payments & webhooks

- Paystack Dashboard → transactions & webhooks delivery log
- Database: `webhook_events` (`processing_status`, `error`, `attempts`)
- Database: `subscription_payments.status`
- Alert idea: failed webhook processing count > threshold in 15 minutes

## Database

- Supabase Dashboard → Database health, disk, connections
- Enable backups / PITR
- Watch slow queries after launch traffic rises

## Performance & uptime

- Vercel Analytics / Speed Insights (optional product enablement)
- External uptime check on `https://<domain>/api/health` (if exposed) or homepage every 1–5 minutes
- Lighthouse CI optional post-deploy sample on homepage + one property URL

## Security signals

- Spike in `/api/webhooks/paystack` 401s → signature or secret mismatch
- Spike in auth failures → possible credential stuffing (enable CAPTCHA / rate limits)
- Unexpected admin audit actions → review `/admin/audit`

## On-call first response

1. Confirm Vercel deployment healthy and domain SSL valid.
2. Confirm Supabase project available.
3. Pause risky crons only if payments misbehave (coordinate with finance).
4. Capture correlation IDs / references from Paystack and `webhook_events`.
5. Communicate status on the agreed internal channel.
