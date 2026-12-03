'use client';

import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';

import { useT } from '@/components/providers/Locale/LocaleProvider';
import type { MessageKey } from '@/lib/i18n/translate';
import { cn } from '@/lib/utils';

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  label: string;
  error?: string;
  hint?: ReactNode;
  /** Show a visible mark for required fields. */
  mark?: boolean;
  id?: string;
};

/** Labelled input; the error and hint are tied to it with aria-describedby. */
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, error, hint, mark, className, id, required, ...props },
  ref
) {
  const auto = useId();
  const fid = id || auto;
  const errId = `${fid}-error`;
  const hintId = `${fid}-hint`;
  const described = [error ? errId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('field', className)}>
      <label htmlFor={fid} className="field-label">
        {label}
        {required && mark !== false ? <span aria-hidden="true"> *</span> : null}
      </label>
      <input
        ref={ref}
        id={fid}
        className="field-input"
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={described}
        aria-required={required || undefined}
        required={undefined}
        {...props}
      />
      {hint ? (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errId} className="field-error" data-testid={`${props.name || fid}-error`}>
          {error}
        </p>
      ) : null}
    </div>
  );
});

export const PasswordField = forwardRef<HTMLInputElement, FieldProps>(function PasswordField(
  { label, error, hint, className, id, required, ...props },
  ref
) {
  const auto = useId();
  const fid = id || auto;
  const errId = `${fid}-error`;
  const hintId = `${fid}-hint`;
  const { t } = useT();
  const [shown, setShown] = useState(false);
  const described = [error ? errId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('field', className)}>
      <label htmlFor={fid} className="field-label">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={fid}
          type={shown ? 'text' : 'password'}
          className="field-input pr-20"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={described}
          aria-required={required || undefined}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShown(v => !v)}
          aria-label={shown ? t('pw.hide') : t('pw.show')}
          aria-pressed={shown}
          className="absolute right-0 top-0 h-11 px-3 text-[14px] underline underline-offset-2"
        >
          {shown ? t('pw.hideShort') : t('pw.showShort')}
        </button>
      </div>
      {hint ? (
        <div id={hintId} className="field-hint">
          {hint}
        </div>
      ) : null}
      {error ? (
        <p id={errId} className="field-error" data-testid={`${props.name || fid}-error`}>
          {error}
        </p>
      ) : null}
    </div>
  );
});

// Upper and lower case are tested with Unicode classes so Turkish letters (İ ı ş ğ) count.
const RULES: Array<[MessageKey, (v: string) => boolean]> = [
  ['pw.rule.length', v => v.length >= 8],
  ['pw.rule.lower', v => /\p{Ll}/u.test(v)],
  ['pw.rule.upper', v => /\p{Lu}/u.test(v)],
  ['pw.rule.number', v => /[0-9]/.test(v)],
  ['pw.rule.symbol', v => /[^\p{L}\p{N}\s]/u.test(v)]
];

export function passwordIsValid(v: string) {
  return RULES.every(([, test]) => test(v));
}

/** Rules stay soft grey; each gets a neutral tick once met. Never red. */
export function PasswordRules({ password, id }: { password: string; id?: string }) {
  const { t } = useT();
  return (
    <ul id={id} className="mt-2 space-y-1 text-[13px] text-soft" aria-label={t('pw.rules')}>
      {RULES.map(([text, test]) => {
        const ok = test(password || '');
        return (
          <li key={text} className="flex items-center gap-2" data-met={ok}>
            <span aria-hidden="true" className="inline-flex h-4 w-4 items-center justify-center">
              {ok ? (
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M3 8.5l3.2 3L13 4.5" />
                </svg>
              ) : (
                <span className="block h-1 w-1 rounded-full bg-current" />
              )}
            </span>
            <span className={ok ? 'text-ink' : undefined}>
              {t(text)}
              {ok ? <span className="sr-only"> {t('pw.done')}</span> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
