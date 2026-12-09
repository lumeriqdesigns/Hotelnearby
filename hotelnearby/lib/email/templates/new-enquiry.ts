import { actionButton, details, layout, paragraph, url, type TemplateRenderer } from '../render';

export const renderNewEnquiry: TemplateRenderer = (data) => {
  const name = String(data.visitor_name ?? 'A guest');
  const listing = String(data.listing_title ?? 'your accommodation');
  const phone = String(data.visitor_phone ?? '').replace(/[^+\d]/g, '');
  const wa = phone ? `https://wa.me/${phone.replace(/^\+/, '')}?text=${encodeURIComponent(`Hello ${name}, thank you for your enquiry about ${listing}.`)}` : '';
  const call = phone ? `tel:${phone}` : '';
  const dashboard = url('/provider/enquiries');
  const items: Array<[string, unknown]> = [
    ['Accommodation', listing], ['Guest', name], ['Phone', data.visitor_phone],
    ['Email', data.visitor_email], ['Check-in', data.check_in], ['Check-out', data.check_out],
    ['Guests', data.guests], ['Message', data.message],
  ];
  const links = [wa ? actionButton('Reply by WhatsApp', wa) : '', call ? actionButton('Call guest', call) : '', actionButton('View in dashboard', dashboard)].filter(Boolean).join(' ');
  const html = layout('You have a new enquiry', `${paragraph(`A guest has contacted you about ${listing}. Reply directly to confirm availability and answer their questions.`)}${details(items)}<p style="margin:22px 0;line-height:2">${links}</p>`, 'A guest has sent a new accommodation enquiry.');
  const text = `You have a new enquiry about ${listing}.\n\n${items.map(([label, value]) => `${label}: ${value || '—'}`).join('\n')}\n\n${wa ? `Reply by WhatsApp: ${wa}\n` : ''}${call ? `Call: ${call}\n` : ''}View in dashboard: ${dashboard}`;
  return { subject: `New enquiry for ${listing}`, html, text };
};
