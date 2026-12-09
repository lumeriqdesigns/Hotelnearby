import 'server-only';
import DOMPurify from 'isomorphic-dompurify';
import { publicEnv } from '@/lib/env';

const ALLOWED_TAGS = ['p','h2','h3','h4','strong','b','em','i','ul','ol','li','a','blockquote','img','hr','br','figure','figcaption'];
const ALLOWED_ATTR = ['href','src','alt','title','target','rel'];

/** Sanitize all editor HTML on the server. Inline images must live in post-covers. */
export function sanitisePostHtml(input: string): string {
  const clean = DOMPurify.sanitize(input, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script','style','iframe','object','embed','form','input','video','audio','svg','math'],
    FORBID_ATTR: ['style','onerror','onclick','onload'],
    ALLOWED_URI_REGEXP: /^(?:(?:https?:|mailto:)|\/(?![\/\\])|#)/i,
  });
  const allowedImagePrefix = `${publicEnv.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/post-covers/`;
  const withTrustedImages = clean.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
    return src?.startsWith(allowedImagePrefix) ? tag : '';
  });
  // Prevent tab-nabbing even when editor markup supplies target=_blank.
  return withTrustedImages.replace(/<a\b([^>]*)>/gi, (tag, attrs: string) => {
    if (!/\btarget=["']_blank["']/i.test(attrs)) return tag;
    const safeAttrs = attrs.replace(/\srel=["'][^"']*["']/i, '');
    return `<a${safeAttrs} rel="noopener noreferrer nofollow">`;
  });
}
