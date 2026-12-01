# Administrator handover guide

Access: sign in with an **administrator** account → `/admin`.

All destructive or privileged actions should leave an audit trail where implemented.

## 1. Destinations

- Path: `/admin/destinations`
- Add or edit destination profiles, landmarks, travel notes.
- Publish only when quality thresholds are met (copy, media, coordinates as required).
- Feature destinations carefully — featured flags affect discovery surfaces.

## 2. Approving properties

- Path: `/admin/properties`
- Review pending listings: photos, description, contact, location.
- Decisions: **Approve**, **Request corrections**, **Reject**, **Suspend**, **Reinstate**.
- Always leave a clear moderation note for non-approve outcomes.
- Verification status is **independent** of subscription status.

## 3. Managing providers & organisations

- Paths: `/admin/organisations`, `/admin/users`
- Review organisation status; suspend abusive accounts.
- Do not demote or suspend the last active administrator.
- Team memberships are managed primarily by providers; intervene only when required for safety.

## 4. Verification applications

- Path: `/admin/trust` (and property verification controls)
- Review evidence documents (private storage).
- Set verification status with a decision note.
- Never trade verification for subscription upsell pressure — keep processes separate.

## 5. Subscriptions & billing

- Path: `/admin/billing`
- Review plans, recent subscriptions, payments, promotion prices.
- Refunds: `/admin/refunds` — follow finance policy; amounts constrained by system rules.
- Do not change tax rates without professional advice.

## 6. Publishing articles (Travel Journal)

- Path: `/admin/travel-journal`
- Create/edit Markdown articles, SEO fields, cover image, tags, related links.
- Use **Preview** before publish.
- Schedule or publish only when quality gates pass (body length, SEO description, image + alt).
- Feature important guides with the featured flag.

## 7. Managing events

- Path: `/admin/events`
- Moderate verified events; public submissions arrive via `/events/submit` into `event_submissions`.
- Hotelnearby does not sell tickets — external links only.

## 8. Reports & trust

- Paths: `/admin/trust`, `/admin/support`, `/admin/reports`
- Handle property reports and support tickets promptly.
- Use reports analytics for engagement trends (views, saves, enquiries).

## 9. Platform settings & permissions

- Settings: `/admin/settings` (non-secret config only)
- Permissions: `/admin/permissions` — grant `content.manage`, `events.manage`, etc. sparingly
- Audit: `/admin/audit`

## 10. Nearby directory

- Path: `/admin/nearby-directory`
- Moderate attractions and local businesses; require verification before public publish.
