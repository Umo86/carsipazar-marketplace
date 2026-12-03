'use client';

import { useMemo, useState } from 'react';

import Link from 'next/link';
import { useForm } from 'react-hook-form';

import { Field } from '@/components/flow/Field';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { requestPasswordReset } from '@/lib/data/password-reset';
import { EMAIL_ENABLED } from '@/lib/flow';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { ForgotPasswordFormData, makeForgotPasswordSchema } from './schema';

export const ForgotPasswordForm = () => {
  const tr = useT();
  const { t, locale } = tr;
  const schema = useMemo(() => makeForgotPasswordSchema(tr), [tr]);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    handleSubmit,
    register,
    formState: { errors, isSubmitting }
  } = useForm<ForgotPasswordFormData>({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  const submit = async (data: ForgotPasswordFormData) => {
    setError(null);
    const result = await requestPasswordReset(data.email, locale);
    if (!result.success) {
      setError(t('auth.resetFailed'));
      return;
    }
    setSent(true);
  };

  return (
    <div className="mx-auto w-full max-w-[440px]" data-testid="forgot-password-form-container">
      <h1 className="heading-lg">{t('auth.resetTitle')}</h1>
      {!EMAIL_ENABLED ? (
        <>
          <p className="alert-line mt-6" data-testid="forgot-password-off">
            {t('auth.resetOff')}
          </p>
          <p className="mt-4 text-soft">{t('auth.resetOffHelp')}</p>
        </>
      ) : sent ? (
        <p className="alert-line mt-6" role="status">
          {t('auth.resetSent')}
        </p>
      ) : (
        <form onSubmit={handleSubmit(submit)} noValidate className="mt-6 space-y-5" data-testid="forgot-password-form">
          <p className="text-soft">{t('auth.resetIntro')}</p>
          <div role="alert">{error ? <p className="alert-line alert-error">{error}</p> : null}</div>
          <Field label={t('auth.email')} type="email" autoComplete="email" error={errors.email?.message} data-testid="forgot-password-email-input" {...register('email')} />
          <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting} data-testid="forgot-password-submit-button">
            {t('auth.sendReset')}
          </button>
        </form>
      )}
      <Link href={`/${locale}/login`} className="btn btn-secondary mt-8 w-full" data-testid="forgot-password-back-to-login-link">
        {t('auth.backToLogin')}
      </Link>
    </div>
  );
};
