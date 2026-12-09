import { actionButton, layout, paragraph, url, type TemplateRenderer } from '../render';
export const renderSubscriptionCancelled: TemplateRenderer = (data) => {
  const until = String(data.access_until ?? 'the end of your paid period'); const href = url('/provider/billing');
  return { subject: 'Your Hotelnearby subscription was cancelled', html: layout('Your subscription was cancelled', `${paragraph(`Your subscription has been cancelled. Your current access remains available until ${until}. You can review your options or reactivate from billing.`)}<p style="margin:24px 0">${actionButton('Review billing', href)}</p>`), text: `Your subscription was cancelled. Access remains until ${until}. Billing: ${href}` };
};
