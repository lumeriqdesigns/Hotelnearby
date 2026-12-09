import { actionButton, layout, paragraph, url, type TemplateRenderer } from '../render';
export const renderEarlyBirdConversion: TemplateRenderer = (data) => {
  const href = url('/provider/billing?confirm_regular=1');
  const plan = String(data.plan_name ?? 'your plan');
  return {
    subject: 'Confirm your Hotelnearby plan price',
    html: layout('Your early-bird year has ended', `${paragraph(`Your early-bird price for the ${plan} plan has reached its end date. Your current paid access remains governed by your existing billing period. Confirm the regular monthly price to continue without interruption.`)}<p style="margin:24px 0">${actionButton('Confirm regular monthly price', href)}</p>`),
    text: `Your early-bird price has ended. Confirm the regular monthly price for ${plan}: ${href}`,
  };
};
