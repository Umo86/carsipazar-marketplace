'use client';

import { useMemo, useState } from 'react';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { Field, PasswordField, PasswordRules } from '@/components/flow/Field';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { cartLangOf, withLocale } from '@/lib/i18n/locale';
import { signup } from '@/lib/data/customer';
import { safeNextPath } from '@/lib/flow';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { RegisterFormData, makeRegisterFormSchema } from './schema';

export const RegisterForm = () => {
  const tr = useT();
  const { t, locale } = tr;
  const schema = useMemo(() => makeRegisterFormSchema(tr), [tr]);
  const [duplicate, setDuplicate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get('next'));

  const {
    handleSubmit,
    register,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<RegisterFormData>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: '', lastName: '', phone: '', email: '', password: '' }
  });

  const submit = async (data: RegisterFormData) => {
    setDuplicate(false);
    setFormError(null);
    const formData = new FormData();
    formData.append('email', data.email);
    formData.append('password', data.password);
    formData.append('first_name', data.firstName);
    formData.append('last_name', data.lastName);
    formData.append('phone', data.phone);
    formData.append('lang', cartLangOf(locale));

    const res = await signup(formData);
    if (res && typeof res === 'object' && 'id' in res && res.id) {
      router.push(next ? withLocale(next, locale) : `/${locale}/user`);
      router.refresh();
      return;
    }
    const text = String(res || '');
    if (/already exists|already associated|exists/i.test(text)) {
      setDuplicate(true);
      return;
    }
    setFormError(t('auth.createFailed'));
  };

  const password = watch('password');

  return (
    <main className="wrap py-10 md:py-16" data-testid="register-page">
      <div className="mx-auto w-full max-w-[520px]">
        <h1 className="heading-lg">{t('auth.createAccount')}</h1>
        <p className="mt-2 text-soft">{t('checkout.required')}</p>
        <div role="alert" aria-live="assertive">
          {formError ? <p className="alert-line alert-error mt-6">{formError}</p> : null}
        </div>
        <form onSubmit={handleSubmit(submit)} noValidate className="mt-6 space-y-5" data-testid="register-form">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t('checkout.firstName')} required autoComplete="given-name" error={errors.firstName?.message} data-testid="register-first-name-input" {...register('firstName')} />
            <Field label={t('checkout.lastName')} required autoComplete="family-name" error={errors.lastName?.message} data-testid="register-last-name-input" {...register('lastName')} />
          </div>
          <Field
            label={t('auth.email')}
            type="email"
            required
            autoComplete="email"
            error={duplicate ? t('auth.duplicate') : errors.email?.message}
            hint={
              duplicate ? (
                <span>
                  <Link href={`/${locale}/login`} className="underline">
                    {t('auth.loginInstead')}
                  </Link>
                </span>
              ) : undefined
            }
            data-testid="register-email-input"
            {...register('email', { onChange: () => setDuplicate(false) })}
          />
          <Field label={t('checkout.phone')} type="tel" required autoComplete="tel" error={errors.phone?.message} data-testid="register-phone-input" {...register('phone')} />
          <PasswordField
            label={t('auth.password')}
            required
            autoComplete="new-password"
            error={errors.password?.message}
            hint={<PasswordRules password={password} />}
            data-testid="register-password-input"
            {...register('password')}
          />
          <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting} data-testid="register-submit-button">
            {isSubmitting ? t('auth.creating') : t('auth.createAccount')}
          </button>
        </form>
        <div className="mt-10 border-t border-line pt-8">
          <h2 className="heading-sm">{t('auth.haveAccount')}</h2>
          <Link href={`/${locale}/login`} className="btn btn-secondary mt-4 w-full" data-testid="register-login-link">
            {t('auth.logIn')}
          </Link>
        </div>
      </div>
    </main>
  );
};
