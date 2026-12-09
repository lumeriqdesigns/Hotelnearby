import { actionButton, layout, paragraph, url, type TemplateRenderer } from '../render';
export const renderSubscriptionActivated: TemplateRenderer = (data) => {
  const plan = String(data.plan_name ?? 'your plan'); const href = url('/provider');
  return { subject: `Your ${plan} plan is active`, html: layout('Your subscription is active', `${paragraph(`Your ${plan} subscription is now active. You can manage your listings and account from your provider dashboard.`)}<p style="margin:24px 0">${actionButton('Go to dashboard', href)}</p>`), text: `Your ${plan} subscription is active. Dashboard: ${href}` };
};
