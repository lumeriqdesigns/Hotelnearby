import { beforeEach, describe, expect, it, vi } from 'vitest';

const { createPublicClient, mockListings } = vi.hoisted(() => ({ createPublicClient: vi.fn(), mockListings: [] as Array<Record<string, unknown>> }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/public', () => ({ createPublicClient }));

import { executeChatTool } from './tools';

function queryBuilder(data: unknown) {
  const builder: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'order', 'in', 'contains', 'ilike', 'lte', 'limit']) builder[method] = () => builder;
  builder.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve({ data, error: null }).then(resolve, reject);
  return builder;
}

describe('Hotelnearby public listing search tool', () => {
  beforeEach(() => {
    mockListings.splice(0, mockListings.length);
    createPublicClient.mockReturnValue({
      from: (table: string) => queryBuilder(table === 'locations' ? [{ id: 'loc-1', name: 'Ilorin' }, { id: 'loc-2', name: 'Offa' }, { id: 'loc-3', name: 'Omu-Aran' }, { id: 'loc-4', name: 'Lagos' }] : mockListings),
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
    });
  });

  it('returns actual approved listing rows as cards, with current town and Naira prices', async () => {
    mockListings.push({ id: '2a7a3e9b-1b3c-4c01-8f5c-0c9a67c45f11', provider_id: '8e0df9f0-0b91-4db8-96b8-20e9d11e1b44', title: 'Central Comfort Hotel', slug: 'central-comfort-hotel', location_id: 'loc-1', type: 'hotel', price_from_kobo: 2500000, price_to_kobo: 4000000, amenities: ['Generator or power backup'], cover_image_url: 'https://images.example.test/hotel.jpg' });
    const result = await executeChatTool('search_listings', JSON.stringify({ town: 'Ilorin', type: null, max_price_naira: null, amenities: ['Generator or power backup'], query: null })) as { found: Array<Record<string, unknown>> };
    expect(result.found).toHaveLength(1);
    expect(result.found[0]).toMatchObject({ title: 'Central Comfort Hotel', town: 'Ilorin', price_from_naira: 25000, price_to_naira: 40000 });
  });

  it('reports an unlisted town as not covered and returns only the active launch towns', async () => {
    const result = await executeChatTool('search_listings', JSON.stringify({ town: 'Lagos', type: null, max_price_naira: null, amenities: null, query: null })) as { found: unknown[]; town_not_covered: boolean; covered_towns: string[] };
    expect(result).toMatchObject({ found: [], town_not_covered: true, covered_towns: ['Ilorin', 'Offa', 'Omu-Aran'] });
  });
});
