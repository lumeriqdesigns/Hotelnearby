import { actionButton, layout, paragraph, url, type TemplateRenderer } from '../render';
export const renderWelcome: TemplateRenderer = (data) => {
  const name = String(data.name ?? 'there'); const href = url('/provider');
  return { subject: 'Welcome to Hotelnearby', html: layout('Welcome to Hotelnearby', `${paragraph(`Hello ${name}, your provider account is ready. Complete your business profile and add your first accommodation to help guests discover your property.`)}<p style="margin:24px 0">${actionButton('Open your dashboard', href)}</p>`), text: `Hello ${name}, welcome to Hotelnearby. Complete your business profile and add your first accommodation: ${href}` };
};
