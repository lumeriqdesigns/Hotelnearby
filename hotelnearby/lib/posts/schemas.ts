import { z } from 'zod';
import { slugify } from '@/lib/slug';
export const postSchema = z.object({
  type: z.enum(['blog','journal']), title: z.string().trim().min(3).max(160), slug: z.string().trim().min(1).max(180).transform(v=>slugify(v)),
  excerpt: z.string().max(320).optional().nullable(), body: z.string().max(200000), cover_image_url: z.string().url().optional().nullable().or(z.literal('')),
  cover_image_alt: z.string().max(250).optional().nullable(), category_id: z.string().uuid().optional().nullable().or(z.literal('')),
  location_id: z.string().uuid().optional().nullable().or(z.literal('')), tags: z.array(z.string().trim().min(1).max(40)).max(20), is_featured: z.boolean().default(false),
  seo_title: z.string().max(70).optional().nullable(), seo_description: z.string().max(170).optional().nullable(),
  status: z.enum(['draft','published','archived']), published_at: z.string().optional().nullable(),
}).superRefine((value,ctx)=>{if(value.cover_image_url&&!value.cover_image_alt?.trim())ctx.addIssue({code:'custom',path:['cover_image_alt'],message:'Add alt text for the cover image.'});});
