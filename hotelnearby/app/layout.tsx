import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Bricolage_Grotesque, Figtree } from 'next/font/google';
import { publicEnv } from '@/lib/env';
import { serverEnv } from '@/lib/env.server';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const body = Figtree({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
  title: { default: 'Hotelnearby', template: '%s | Hotelnearby' },
  description: 'Find hotels, lodges and guesthouses across Ilorin, Offa and Omu-Aran. Compare places to stay and contact properties directly.',
  openGraph: { type: 'website', siteName: 'Hotelnearby', title: 'Hotelnearby | Find a place to stay in Kwara State', description: 'Discover hotels, lodges and guesthouses in Ilorin, Offa and Omu-Aran.', images: [{ url: '/og?title=Hotelnearby&description=Find%20a%20place%20to%20stay%20in%20Kwara%20State', width: 1200, height: 630, alt: 'Hotelnearby accommodation directory' }] },
  twitter: { card: 'summary_large_image', title: 'Hotelnearby | Find a place to stay in Kwara State', description: 'Discover hotels, lodges and guesthouses in Kwara State.', images: ['/og?title=Hotelnearby&description=Find%20a%20place%20to%20stay%20in%20Kwara%20State'] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  void serverEnv;
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} font-body`}>
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
