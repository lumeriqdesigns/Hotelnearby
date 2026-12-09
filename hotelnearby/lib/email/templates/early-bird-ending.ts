import { actionButton, layout, paragraph, url, type TemplateRenderer } from '../render';
export const renderEarlyBirdEnding: TemplateRenderer = (data) => {
  const end = String(data.early_bird_ends_at ?? 'soon'); const href = url('/provider/billing');
  return { subject: 'Your Hotelnearby early-bird rate ends in 30 days', html: layout('Your early-bird rate ends in 30 days', `${paragraph(`Your early-bird pricing is scheduled to end on ${end}. Your subscription will move to the standard plan price after this period. Review your plan details before the change.`)}<p style="margin:24px 0">${actionButton('Review plan details', href)}</p>`), text: `Your early-bird rate ends on ${end}. Review your plan: ${href}` };
};
