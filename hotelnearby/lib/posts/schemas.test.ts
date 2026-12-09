import { describe, expect, it } from 'vitest';
import { postSchema } from './schemas';

const validPost = {
  type: 'blog', title: 'A useful stay guide', slug: 'A Useful Stay Guide', excerpt: 'A short introduction.',
  body: '<p>Article body</p>', cover_image_url: null, cover_image_alt: '', category_id: null, location_id: null,
  tags: ['guide'], is_featured: false, seo_title: 'A useful stay guide', seo_description: 'A useful description for search.',
  status: 'draft', published_at: null,
};

describe('postSchema', () => {
  it('normalises editable slugs and accepts a valid draft', () => {
    const result = postSchema.parse(validPost);
    expect(result.slug).toBe('a-useful-stay-guide');
    expect(result.status).toBe('draft');
  });
  it('enforces the excerpt limit', () => {
    expect(() => postSchema.parse({ ...validPost, excerpt: 'x'.repeat(321) })).toThrow();
  });
  it('requires alt text when a cover image is set', () => {
    expect(() => postSchema.parse({ ...validPost, cover_image_url: 'https://example.com/cover.webp' })).toThrow();
  });
});
