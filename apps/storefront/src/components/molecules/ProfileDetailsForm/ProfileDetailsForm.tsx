'use client';

import { FC, useMemo, useState } from 'react';

import { HttpTypes } from '@medusajs/types';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { Field } from '@/components/flow/Field';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { updateCustomer } from '@/lib/data/customer';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { ProfileDetailsFormData, makeProfileDetailsSchema } from './schema';

interface Props {
  defaultValues: ProfileDetailsFormData;
  handleClose?: () => void;
}

export const ProfileDetailsForm: FC<Props> = ({ defaultValues, handleClose }) => {
  const tr = useT();
  const { t } = tr;
  const schema = useMemo(() => makeProfileDetailsSchema(tr), [tr]);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const {
    handleSubmit,
    register,
    formState: { errors, isSubmitting }
  } = useForm<ProfileDetailsFormData>({ resolver: zodResolver(schema), defaultValues });

  const submit = async (data: ProfileDetailsFormData) => {
    try {
      await updateCustomer({ first_name: data.firstName, last_name: data.lastName, phone: data.phone } as HttpTypes.StoreUpdateCustomer);
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    setError(null);
    router.refresh();
    handleClose?.();
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="mt-4 max-w-[520px] space-y-5" data-testid="profile-details-form">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('checkout.firstName')} required autoComplete="given-name" error={errors.firstName?.message} {...register('firstName')} />
        <Field label={t('checkout.lastName')} required autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
      </div>
      <Field label={t('checkout.phone')} type="tel" required autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
      <Field label={t('auth.email')} readOnly hint={t('account.emailChange')} {...register('email')} />
      <div role="alert">{error ? <p className="alert-line alert-error">{error}</p> : null}</div>
      <div className="flex gap-3">
        <button type="submit" className="btn btn-primary" disabled={isSubmitting} data-testid="profile-details-form-submit-button">
          {t('common.save')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={handleClose}>
          {t('common.cancel')}
        </button>
      </div>
    </form>
  );
};
