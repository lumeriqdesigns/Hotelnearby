import type { ReactNode } from 'react';
import { SiteNavbarServer } from '@/components/layout/site-navbar-server';
import { SiteFooter } from '@/components/layout/site-footer';
import { CookieNotice } from '@/components/layout/cookie-notice';
import { HotelnearbyChat } from '@/components/public/hotelnearby-chat';
import { ServiceWorkerRegister } from '@/components/public/service-worker-register';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return <><a className="skip-link" href="#main-content">Skip to content</a><SiteNavbarServer /><main id="main-content" tabIndex={-1} className="min-h-[55vh]">{children}</main><SiteFooter /><CookieNotice /><HotelnearbyChat /><ServiceWorkerRegister /></>;
}
