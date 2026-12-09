'use client';

import { useId, useState, type ReactNode } from 'react';

export const authInputClass =
  'block w-full rounded-xl border border-[#0E3B35]/15 bg-white/80 px-4 py-3 text-base text-[#0B1F1C] ' +
  'placeholder:text-[#0B1F1C]/40 shadow-sm outline-none transition focus:border-[#1F7A6D] focus:ring-4 ' +
  'focus:ring-[#1F7A6D]/20 motion-reduce:transition-none';

const RULES = [
  { id: 'length', label: 'At least 8 characters', test: (v: string) => v.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (v: string) => /[A-Z]/.test(v) },
  { id: 'number', label: 'One number', test: (v: string) => /\d/.test(v) },
  { id: 'symbol', label: 'One symbol, such as ! or #', test: (v: string) => /[^A-Za-z0-9]/.test(v) },
] as const;

const STRENGTH = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'] as const;
const STRENGTH_BAR = ['bg-[#0B1F1C]/10', 'bg-red-500', 'bg-amber-500', 'bg-[#1F7A6D]', 'bg-[#0E3B35]'] as const;

type PasswordInputProps = {
  name?: string;
  label?: string;
  autoComplete?: 'current-password' | 'new-password';
  /** Show the live checklist and strength bar (use on register and reset pages). */
  showGuide?: boolean;
  /** Something to show on the right of the label, e.g. a "Forgot password?" link. */
  labelAction?: ReactNode;
  required?: boolean;
  id?: string;
  describedBy?: string;
};

export function PasswordInput({
  name = 'password',
  label = 'Password',
  autoComplete = 'current-password',
  showGuide = false,
  labelAction,
  required = true,
  id,
  describedBy,
}: PasswordInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const guideId = `${inputId}-guide`;
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState('');

  const results = RULES.map((rule) => ({ ...rule, ok: rule.test(value) }));
  const score = results.filter((r) => r.ok).length;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-medium text-[#0B1F1C]">
          {label}
        </label>
        {labelAction}
      </div>

      <div className="relative mt-1.5">
        {/* Uncontrolled on purpose: the browser's password manager and form reset keep working. */}
        <input
          id={inputId}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          required={required}
          maxLength={128}
          onChange={showGuide ? (event) => setValue(event.target.value) : undefined}
          aria-describedby={[showGuide ? guideId : undefined, describedBy].filter(Boolean).join(' ') || undefined}
          className={`${authInputClass} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-[#0B1F1C]/60 outline-none transition hover:text-[#0B1F1C] focus-visible:ring-4 focus-visible:ring-[#E9B949]/50 motion-reduce:transition-none"
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>

      {showGuide && (
        <div id={guideId} className="mt-3 rounded-xl bg-[#0E3B35]/5 p-3.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={`h-1.5 flex-1 rounded-full transition-colors motion-reduce:transition-none ${
                  step <= score ? STRENGTH_BAR[score] : 'bg-[#0B1F1C]/10'
                }`}
              />
            ))}
          </div>
          <p className="mt-2 text-sm font-medium text-[#0B1F1C]" aria-live="polite">
            Password strength: {value ? STRENGTH[score] : 'not started'}
          </p>
          <ul className="mt-2 space-y-1.5">
            {results.map((rule) => (
              <li key={rule.id} className="flex items-center gap-2 text-sm text-[#0B1F1C]/80">
                <span
                  aria-hidden="true"
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                    rule.ok ? 'bg-[#1F7A6D] text-white' : 'bg-[#0B1F1C]/10 text-transparent'
                  }`}
                >
                  ✓
                </span>
                <span>
                  {rule.label}
                  <span className="sr-only">{rule.ok ? ' (done)' : ' (not yet)'}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function EyeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.9 10.9 0 0 1 12 19C5.5 19 2 12 2 12a18.6 18.6 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12A3 3 0 1 1 9.88 9.88" />
      <path d="m2 2 20 20" />
    </svg>
  );
}
