import { actionButton, escapeHtml, layout, paragraph, url, type TemplateRenderer } from '../render';
export const renderListingRejected: TemplateRenderer = (data) => {
  const title = String(data.listing_title ?? 'Your accommodation'); const reason = String(data.reason ?? 'Please review the listing details and try again.'); const href = url('/provider/listings');
  return { subject: `Update needed for ${title}`, html: layout('Your listing needs an update', `${paragraph(`${title} was not approved yet. Please review the reason below and make the necessary changes.`)}<div style="padding:14px 16px;background:#f7faf8;border-left:3px solid #E9B949;border-radius:8px;margin:18px 0;line-height:1.7">${escapeHtml(reason)}</div><p style="margin:24px 0">${actionButton('Edit listing', href)}</p>`), text: `${title} needs an update. Reason: ${reason}. Edit listing: ${href}` };
};
