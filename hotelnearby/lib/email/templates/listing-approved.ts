import { actionButton, layout, paragraph, url, type TemplateRenderer } from '../render';
export const renderListingApproved: TemplateRenderer = (data) => {
  const title = String(data.listing_title ?? 'Your accommodation'); const href = url('/provider/listings');
  return { subject: `${title} is approved on Hotelnearby`, html: layout('Your listing is approved', `${paragraph(`${title} has been approved and can now appear in the Hotelnearby directory, subject to your subscription being active.`)}<p style="margin:24px 0">${actionButton('View listing', href)}</p>`), text: `${title} has been approved. View listing: ${href}` };
};
