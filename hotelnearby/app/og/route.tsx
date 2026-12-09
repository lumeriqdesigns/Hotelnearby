import { ImageResponse } from 'next/og';
export const runtime = 'edge';
// Only route-segment config may be exported from a Route Handler.
// alt/size/contentType are metadata-file (opengraph-image) conventions and are invalid here.
const size = { width: 1200, height: 630 };
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = (searchParams.get('title') || 'Find a place to stay in Kwara State').slice(0, 90);
  const description = (searchParams.get('description') || 'Hotels, lodges and guesthouses in Ilorin, Offa and Omu-Aran.').slice(0, 150);
  return new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '76px', background: '#0E3B35', color: '#fff', fontFamily: 'sans-serif' }}><div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 30, color: '#E9B949' }}><div style={{ width: 20, height: 20, borderRadius: 20, background: '#E9B949' }} /> HOTELNEARBY</div><div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}><div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.08, maxWidth: 1020 }}>{title}</div><div style={{ fontSize: 30, color: '#DCEAE5', maxWidth: 950 }}>{description}</div></div><div style={{ fontSize: 22, color: '#E9B949' }}>Ilorin · Offa · Omu-Aran</div></div>, size);
}
