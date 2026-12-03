'use client';

import { useState } from 'react';

import Link from 'next/link';
import { useForm } from 'react-hook-form';

import { Field } from '@/components/flow/Field';
import { requestPasswordReset } from '@/lib/data/password-reset';
import { EMAIL_ENABLED } from '@/lib/flow';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { ForgotPasswordFormData, forgotPasswordSchema } from './schema';

export const ForgotPasswordForm = () => {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    handleSubmit,
    register,
    formState: { errors, isSubmitting }
  } = useForm<ForgotPasswordFormData>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } });

  const submit = async (data: ForgotPasswordFormData) => {
    setError(null);
    const result = await requestPasswordReset(data.email);
    if (!result.success) {
      setError('We could not start the reset. Please try again.');
      return;
    }
    setSent(true);
  };

  return (
    <div className="mx-auto w-full max-w-[440px]" data-testid="forgot-password-form-container">
      <h1 className="heading-lg">Reset your password</h1>
      {!EMAIL_ENABLED ? (
        <>
          <p className="alert-line mt-6" data-testid="forgot-password-off">
            Password reset by email is not switched on yet.
          </p>
          <p className="mt-4 text-soft">If you cannot log in, please contact us and we will help you get back into your account.</p>
        </>
      ) : sent ? (
        <p className="alert-line mt-6" role="status">
          If an account exists for that email, a reset link is on its way. The link works for 15 minutes.
        </p>
      ) : (
        <form onSubmit={handleSubmit(submit)} noValidate className="mt-6 space-y-5" data-testid="forgot-password-form">
          <p className="text-soft">Enter the email you signed up with and we will send you a reset link.</p>
          <div role="alert">{error ? <p className="alert-line alert-error">{error}</p> : null}</div>
          <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} data-testid="forgot-password-email-input" {...register('email')} />
          <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting} data-testid="forgot-password-submit-button">
            Send reset link
          </button>
        </form>
      )}
      <Link href="/login" className="btn btn-secondary mt-8 w-full" data-testid="forgot-password-back-to-login-link">
        Back to log in
      </Link>
    </div>
  );
};
