'use client';

import { useState } from 'react';

import Link from 'next/link';
import { useForm } from 'react-hook-form';

import { PasswordField, PasswordRules } from '@/components/flow/Field';
import { updateCustomerPassword } from '@/lib/data/customer';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { ProfilePasswordFormData, profilePasswordSchema } from './schema';

export const ProfilePasswordForm = ({ token }: { token?: string }) => {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    handleSubmit,
    register,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<ProfilePasswordFormData>({
    resolver: zodResolver(profilePasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' }
  });

  const submit = async (data: ProfilePasswordFormData) => {
    setError(null);
    if (!token) {
      setError('This reset link is not valid. Ask for a new one.');
      return;
    }
    const res = await updateCustomerPassword(data.newPassword, token);
    if (res.success) setDone(true);
    else setError('We could not change the password. The link may have expired.');
  };

  if (done) {
    return (
      <div className="mx-auto w-full max-w-[440px]">
        <h1 className="heading-lg">Password changed</h1>
        <p className="mt-3 text-soft">You can now log in with your new password.</p>
        <Link href="/login" className="btn btn-primary mt-6 w-full">
          Log in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="mx-auto w-full max-w-[440px] space-y-5">
      <h1 className="heading-lg">Set a new password</h1>
      <div role="alert">{error ? <p className="alert-line alert-error">{error}</p> : null}</div>
      <PasswordField label="New password" required autoComplete="new-password" error={errors.newPassword?.message} hint={<PasswordRules password={watch('newPassword')} />} {...register('newPassword')} />
      <PasswordField label="Repeat new password" required autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
      <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting}>
        Set new password
      </button>
    </form>
  );
};
