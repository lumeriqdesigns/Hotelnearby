import { z } from 'zod';
export const chatMessageSchema = z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(500) });
export const chatRequestSchema = z.object({ messages: z.array(chatMessageSchema).min(1).max(8) }).superRefine((value, ctx) => {
  if (value.messages.at(-1)?.role !== 'user') ctx.addIssue({ code: 'custom', message: 'The last message must be from the visitor.', path: ['messages'] });
});
export const searchListingsSchema = z.object({
  town: z.string().trim().min(1).max(80).nullable().optional(),
  type: z.enum(['hotel', 'guesthouse', 'lodge', 'resort', 'apartment']).nullable().optional(),
  max_price_naira: z.number().int().positive().max(100000000).nullable().optional(),
  amenities: z.array(z.string().trim().min(1).max(80)).max(12).nullable().optional(),
  query: z.string().trim().min(1).max(120).nullable().optional(),
}).strict().transform((value) => ({ town: value.town ?? undefined, type: value.type ?? undefined, max_price_naira: value.max_price_naira ?? undefined, amenities: value.amenities ?? undefined, query: value.query ?? undefined }));
export const siteInfoSchema = z.object({ topic: z.enum(['pricing', 'how_it_works_for_guests', 'how_to_list_your_hotel', 'contact', 'towns_covered', 'privacy']) }).strict();
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type SearchListingsArgs = z.infer<typeof searchListingsSchema>;
