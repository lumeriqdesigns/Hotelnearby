import { publicEnv } from '@/lib/env';
import type { EmailTemplateData, RenderedEmail } from './types';

const siteUrl = publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
const pine = '#0E3B35';
const lagoon = '#1F7A6D';
const saffron = '#E9B949';
const mist = '#E9F1EE';

export function absoluteUrl(path: string): string {
  return new URL(path.startsWith('/') ? path : `/${path}`, `${siteUrl}/`).toString();
}

export function escapeHtml(value: unknown): string {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (character) => entities[character] ?? character);
}

function button(label: string, href: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;background:${lagoon};color:#fff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:700">${escapeHtml(label)}</a>`;
}

export function layout(title: string, body: string, preheader = ''): string {
  return `<!doctype html><html><body style="margin:0;background:${mist};font-family:Arial,Helvetica,sans-serif;color:#0B1F1C"><div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preheader)}</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${mist};padding:28px 12px"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #dce8e3;border-radius:18px;overflow:hidden"><tr><td style="background:${pine};padding:22px 28px;color:#fff"><div style="font-size:20px;font-weight:700;letter-spacing:-.4px">Hotelnearby<span style="color:${saffron}">.</span></div></td></tr><tr><td style="padding:30px 28px"><h1 style="margin:0 0 16px;color:${pine};font-size:24px;line-height:1.25">${escapeHtml(title)}</h1>${body}</td></tr><tr><td style="padding:18px 28px;background:#f7faf8;color:#64746e;font-size:12px;line-height:1.6">You received this email because you use Hotelnearby.<br>Find a place to stay across Kwara State.</td></tr></table></td></tr></table></body></html>`;
}

export function paragraph(value: unknown): string {
  return `<p style="font-size:15px;line-height:1.7;color:#34443e;margin:0 0 16px">${escapeHtml(value)}</p>`;
}

export function details(items: Array<[string, unknown]>): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="margin:18px 0;border-collapse:collapse">${items.map(([label, value]) => `<tr><td style="padding:9px 0;border-bottom:1px solid #e7eeea;color:#687871;font-size:13px;width:34%">${escapeHtml(label)}</td><td style="padding:9px 0;border-bottom:1px solid #e7eeea;color:#0B1F1C;font-size:14px;white-space:pre-wrap">${escapeHtml(value || '—')}</td></tr>`).join('')}</table>`;
}

export function actionButton(label: string, href: string): string { return button(label, href); }
export function url(path: string): string { return absoluteUrl(path); }
export function textLines(lines: unknown[]): string { return lines.map((line) => String(line ?? '')).join('\n\n'); }
export type TemplateRenderer = (data: EmailTemplateData) => RenderedEmail;
