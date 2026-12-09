import { actionButton, layout, paragraph, url, type TemplateRenderer } from '../render';
export const renderPaymentFailed: TemplateRenderer = (data) => {
  const days = Number(data.grace_days_left ?? 0);
  const requestedUrl = typeof data.update_payment_url === 'string' ? data.update_payment_url : '';
  let href = url('/provider/billing');
  try { const parsed = new URL(requestedUrl); if (parsed.protocol === 'https:' && parsed.hostname === 'paystack.com') href = requestedUrl; } catch { /* use the billing page fallback */ }
  return { subject: 'Action needed: your Hotelnearby payment failed', html: layout('We could not confirm your payment', `${paragraph(`Your latest subscription payment was unsuccessful. You have ${days} day${days === 1 ? '' : 's'} left in your access grace period. Update your payment details to avoid interruption.`)}<p style="margin:24px 0">${actionButton('Update payment', href)}</p>`), text: `Your payment failed. You have ${days} grace days left. Update payment: ${href}` };
};
