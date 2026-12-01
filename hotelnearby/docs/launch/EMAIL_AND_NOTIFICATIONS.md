# Email and notifications (production)

## Channels

| Notification | Mechanism |
|--------------|-----------|
| Account verification | Supabase Auth email templates + SMTP |
| Password recovery | Supabase Auth recovery email |
| Provider team invitation | App-generated link; deliver via configured mail or secure share |
| Property enquiry | Stored enquiry + optional provider notification path |
| Verification decisions | Admin/trust workflow notes; notify providers via support process |
| Subscription receipts | Paystack customer email + in-app billing history |
| Payment failures | Subscription status → grace; provider sees dashboard status |

## Supabase Auth email setup

1. Project Settings → Auth → SMTP: configure production SMTP (or Supabase email with production limits understood).
2. Customise templates: confirm signup, magic link (if used), reset password — include Hotelnearby branding and production URLs only.
3. Test delivery to multiple mailbox providers (Gmail, Outlook, mobile).
4. Ensure From address uses a domain you control (SPF/DKIM/DMARC).

## Application notifications

- Support WhatsApp number: set `NEXT_PUBLIC_SUPPORT_WHATSAPP` and/or platform setting `support_whatsapp`.
- Contact email: platform setting `contact_email` via `/admin/settings`.
- Enquiry notifications: confirm providers receive enquiry visibility in the dashboard; optional email bridge is environment-dependent.
- Admin notification flags: `notification_preferences` in platform settings (email delivery still depends on SMTP).

## Operational checks before launch

- [ ] Signup confirmation email arrives < 2 minutes
- [ ] Password reset completes end-to-end
- [ ] Enquiry creates a durable record visible to the property owner
- [ ] Paystack sends payment receipts in live/test as expected
- [ ] No secrets appear in email bodies
