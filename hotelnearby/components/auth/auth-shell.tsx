import type { ReactNode } from 'react';
import { Logo } from '@/components/auth/logo';

/**
 * Shared layout for every auth page (login, register, forgot password, reset password).
 * Desktop: photo with glass bento tiles on the left, glass form card on the right.
 * Mobile: a short photo banner on top of the form.
 *
 * Put your photo at public/images/auth-hero.jpg (landscape or portrait, at least 1600px tall, under 400 KB).
 * Without it a solid pine background is used.
 */
type AuthShellProps = {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
};

const display = 'font-[family-name:var(--font-display)]';

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <><a className="skip-link" href="#auth-main">Skip to content</a><main id="auth-main" tabIndex={-1} className="min-h-dvh bg-[#E9F1EE] text-[#0B1F1C] lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Mobile banner */}
      <div className="relative h-36 overflow-hidden lg:hidden">
        <HeroBackdrop />
        <div className="relative flex h-full items-end p-5">
          <Logo light />
        </div>
      </div>

      {/* Desktop photo side */}
      <aside className="relative hidden overflow-hidden lg:block">
        <HeroBackdrop />
        <div className="relative flex h-full min-h-dvh flex-col justify-between p-10 xl:p-14">
          <Logo light />

          <div className="grid max-w-xl grid-cols-2 gap-3">
            <div className="col-span-2 rounded-3xl border border-white/25 bg-white/10 p-6 backdrop-blur-md">
              <p className={`${display} text-3xl font-semibold leading-tight tracking-tight text-white`}>
                Fill more rooms in Ilorin, Offa and Omu-Aran.
              </p>
              <p className="mt-3 max-w-md text-base leading-relaxed text-white/80">
                Guests nearby find your hotel and contact you directly.
              </p>
            </div>
            <div className="rounded-3xl border border-white/25 bg-white/10 p-5 backdrop-blur-md">
              <p className={`${display} text-xl font-semibold text-white`}>14-day free trial</p>
              <p className="mt-1.5 text-sm leading-relaxed text-white/80">Try it before you pay. One trial per person.</p>
            </div>
            <div className="rounded-3xl border border-white/25 bg-white/10 p-5 backdrop-blur-md">
              <p className={`${display} text-xl font-semibold text-white`}>Enquiries in your dashboard</p>
              <p className="mt-1.5 text-sm leading-relaxed text-white/80">Reply by call or WhatsApp.</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Form side */}
      <section className="relative flex items-center justify-center overflow-hidden px-5 py-10 sm:px-10 lg:min-h-dvh">

        <div className="relative w-full max-w-md rounded-3xl border border-white/70 bg-white/55 p-7 shadow-[0_24px_60px_-24px_rgba(14,59,53,0.45)] backdrop-blur-xl sm:p-9">
          <h1 className={`${display} text-3xl font-semibold tracking-tight`}>{title}</h1>
          {description && <p className="mt-2 text-base leading-relaxed text-[#0B1F1C]/70">{description}</p>}
          {children}
          {footer && <div className="mt-7 border-t border-[#0E3B35]/10 pt-5 text-sm text-[#0B1F1C]/75">{footer}</div>}
        </div>
      </section>
    </main></>
  );
}

function HeroBackdrop() {
  return (
    <>
      <div className="absolute inset-0 bg-[#0E3B35]" />
      <div className="absolute inset-0 bg-gradient-to-br from-[#0E3B35] via-[#145A51] to-[#06201C]" />
      <div className="absolute inset-0 bg-[#06201C]/60" />
    </>
  );
}

