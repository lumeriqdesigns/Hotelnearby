'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

const COOKIE_NAME = 'hotelnearby_cookie_choice';
export function CookieNotice() {
  const [visible, setVisible] = useState(false);
  useEffect(() => { setVisible(!document.cookie.split('; ').some((item) => item.startsWith(`${COOKIE_NAME}=`))); }, []);
  function choose(choice: 'essential') {
    document.cookie = `${COOKIE_NAME}=${choice}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    setVisible(false);
  }
  if (!visible) return null;
  return <aside aria-label="Cookie notice" className="fixed bottom-3 left-3 right-3 z-50 mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-white/80 bg-white/90 p-4 shadow-[0_16px_50px_-20px_rgba(14,59,53,.4)] backdrop-blur-2xl sm:flex-row sm:items-center sm:justify-between">
    <p className="text-sm leading-6 text-ink/75">Hotelnearby uses essential cookies to keep the site working. We do not use analytics cookies. <Link href="/privacy" className="font-semibold text-pine underline underline-offset-2">Privacy details</Link>.</p>
    <Button size="sm" onClick={() => choose('essential')}>Got it</Button>
  </aside>;
}
