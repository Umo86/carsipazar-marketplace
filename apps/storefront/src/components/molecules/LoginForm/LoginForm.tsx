'use client';

import { useMemo, useState } from 'react';

import Link from 'next/link';
import { cartLangOf, withLocale } from '@/lib/i18n/locale';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { Field, PasswordField } from '@/components/flow/Field';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { login, transferCart } from '@/lib/data/customer';
import { safeNextPath } from '@/lib/flow';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { LoginFormData, makeLoginFormSchema } from './schema';

export const LoginForm = () => {
  const tr = useT();
  const { t, locale } = tr;
  const schema = useMemo(() => makeLoginFormSchema(tr), [tr]);
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const expired = searchParams.get('sessionExpired') === 'true';
  const required = searchParams.get('sessionRequired') === 'true';
  const next = safeNextPath(searchParams.get('next'));

  const {
    handleSubmit,
    register,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormData>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const submit = async (data: LoginFormData) => {
    setFailed(false);
    const formData = new FormData();
    formData.append('email', data.email);
    formData.append('password', data.password);
    formData.append('lang', cartLangOf(locale));
    const res = await login(formData);
    if (!res.success) {
      setFailed(true);
      return;
    }
    await transferCart().catch(() => null);
    router.push(next ? withLocale(next, locale) : `/${locale}/user`);
    router.refresh();
  };

  const banner = expired
    ? t('auth.sessionEnded')
    : required
      ? t('auth.loginRequired')
      : null;

  return (
    <main className="wrap py-10 md:py-16" data-testid="login-page">
      <div className="mx-auto w-full max-w-[440px]">
        <h1 className="heading-lg">{t('auth.logIn')}</h1>
        {banner ? (
          <p className="alert-line mt-6" data-testid="login-auth-alert">
            {banner}
          </p>
        ) : null}
        <div role="alert" aria-live="assertive" data-testid="login-error">
          {failed ? <p className="alert-line alert-error mt-6">{t('auth.wrong')}</p> : null}
        </div>
        <form onSubmit={handleSubmit(submit)} noValidate className="mt-6 space-y-5" data-testid="login-form">
          <Field
            label={t('auth.email')}
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            data-testid="login-email-input"
            {...register('email', { onChange: () => setFailed(false) })}
          />
          <PasswordField
            label={t('auth.password')}
            autoComplete="current-password"
            error={errors.password?.message}
            data-testid="login-password-input"
            {...register('password', { onChange: () => setFailed(false) })}
          />
          <div>
            <Link href={`/${locale}/forgot-password`} className="btn-link" data-testid="login-forgot-password-link">
              {t('auth.forgot')}
            </Link>
          </div>
          <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting} data-testid="login-submit-button">
            {isSubmitting ? t('auth.loggingIn') : t('auth.logIn')}
          </button>
        </form>
        <div className="mt-10 border-t border-line pt-8">
          <h2 className="heading-sm">{t('auth.newHere')}</h2>
          <Link href={next ? `/${locale}/register?next=${encodeURIComponent(next)}` : `/${locale}/register`} className="btn btn-secondary mt-4 w-full" data-testid="login-register-link">
            {t('auth.createAccount')}
          </Link>
        </div>
      </div>
    </main>
  );
};
