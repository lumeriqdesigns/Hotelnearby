import type { Metadata } from 'next';
export const metadata: Metadata = { robots: { index: false, follow: false, noarchive: true } };
import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh font-body">{children}</div>;
}
