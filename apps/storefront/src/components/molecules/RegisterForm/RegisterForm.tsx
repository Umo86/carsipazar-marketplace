'use client';

import { useState } from 'react';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { Field, PasswordField, PasswordRules } from '@/components/flow/Field';
import { signup } from '@/lib/data/customer';
import { safeNextPath } from '@/lib/flow';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { RegisterFormData, registerFormSchema } from './schema';

export const RegisterForm = () => {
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
    resolver: zodResolver(registerFormSchema),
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

    const res = await signup(formData);
    if (res && typeof res === 'object' && 'id' in res && res.id) {
      router.push(next || '/user');
      router.refresh();
      return;
    }
    const text = String(res || '');
    if (/already exists|already associated|exists/i.test(text)) {
      setDuplicate(true);
      return;
    }
    setFormError('We could not create your account. Please check your details and try again.');
  };

  const password = watch('password');

  return (
    <main className="wrap py-10 md:py-16" data-testid="register-page">
      <div className="mx-auto w-full max-w-[520px]">
        <h1 className="heading-lg">Create account</h1>
        <p className="mt-2 text-soft">Fields marked * are required.</p>
        <div role="alert" aria-live="assertive">
          {formError ? <p className="alert-line alert-error mt-6">{formError}</p> : null}
        </div>
        <form onSubmit={handleSubmit(submit)} noValidate className="mt-6 space-y-5" data-testid="register-form">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="First name" required autoComplete="given-name" error={errors.firstName?.message} data-testid="register-first-name-input" {...register('firstName')} />
            <Field label="Last name" required autoComplete="family-name" error={errors.lastName?.message} data-testid="register-last-name-input" {...register('lastName')} />
          </div>
          <Field
            label="Email"
            type="email"
            required
            autoComplete="email"
            error={duplicate ? 'An account with this email already exists.' : errors.email?.message}
            hint={
              duplicate ? (
                <span>
                  <Link href="/login" className="underline">
                    Log in instead
                  </Link>
                </span>
              ) : undefined
            }
            data-testid="register-email-input"
            {...register('email', { onChange: () => setDuplicate(false) })}
          />
          <Field label="Phone" type="tel" required autoComplete="tel" error={errors.phone?.message} data-testid="register-phone-input" {...register('phone')} />
          <PasswordField
            label="Password"
            required
            autoComplete="new-password"
            error={errors.password?.message}
            hint={<PasswordRules password={password} />}
            data-testid="register-password-input"
            {...register('password')}
          />
          <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting} data-testid="register-submit-button">
            {isSubmitting ? 'Creating account' : 'Create account'}
          </button>
        </form>
        <div className="mt-10 border-t border-line pt-8">
          <h2 className="heading-sm">Already have an account?</h2>
          <Link href="/login" className="btn btn-secondary mt-4 w-full" data-testid="register-login-link">
            Log in
          </Link>
        </div>
      </div>
    </main>
  );
};
