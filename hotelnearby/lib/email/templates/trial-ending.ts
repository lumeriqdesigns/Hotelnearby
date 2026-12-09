import { actionButton, layout, paragraph, url, type TemplateRenderer } from '../render';
export const renderTrialEnding: TemplateRenderer = (data) => {
  const name = String(data.name ?? 'there'); const end = String(data.trial_ends_at ?? 'soon'); const href = url('/provider/billing');
  return { subject: 'Your Hotelnearby free trial ends in 3 days', html: layout('Your free trial ends in 3 days', `${paragraph(`Hello ${name}, your free trial is scheduled to end on ${end}. Choose a plan before then to keep your listings visible to guests.`)}<p style="margin:24px 0">${actionButton('Choose a plan', href)}</p>`), text: `Hello ${name}, your free trial ends on ${end}. Choose a plan: ${href}` };
};
