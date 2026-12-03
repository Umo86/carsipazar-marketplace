'use client';

import { useMemo, useState } from 'react';

import Link from 'next/link';
import { useForm } from 'react-hook-form';

import { PasswordField, PasswordRules } from '@/components/flow/Field';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { updateCustomerPassword } from '@/lib/data/customer';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { ProfilePasswordFormData, makeProfilePasswordSchema } from './schema';

export const ProfilePasswordForm = ({ token }: { token?: string }) => {
  const tr = useT();
  const { t, locale } = tr;
  const schema = useMemo(() => makeProfilePasswordSchema(tr), [tr]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    handleSubmit,
    register,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<ProfilePasswordFormData>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: '', confirmPassword: '' }
  });

  const submit = async (data: ProfilePasswordFormData) => {
    setError(null);
    if (!token) {
      setError(t('auth.linkInvalid'));
      return;
    }
    const res = await updateCustomerPassword(data.newPassword, token);
    if (res.success) setDone(true);
    else setError(t('auth.changeFailed'));
  };

  if (done) {
    return (
      <div className="mx-auto w-full max-w-[440px]">
        <h1 className="heading-lg">{t('auth.pwChanged')}</h1>
        <p className="mt-3 text-soft">{t('auth.pwChangedText')}</p>
        <Link href={`/${locale}/login`} className="btn btn-primary mt-6 w-full">
          {t('auth.logIn')}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="mx-auto w-full max-w-[440px] space-y-5">
      <h1 className="heading-lg">{t('auth.setNew')}</h1>
      <div role="alert">{error ? <p className="alert-line alert-error">{error}</p> : null}</div>
      <PasswordField label={t('auth.newPassword')} required autoComplete="new-password" error={errors.newPassword?.message} hint={<PasswordRules password={watch('newPassword')} />} {...register('newPassword')} />
      <PasswordField label={t('auth.repeatPassword')} required autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
      <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting}>
        {t('auth.setNewButton')}
      </button>
    </form>
  );
};
