'use client';

import { FC, useState } from 'react';

import { HttpTypes } from '@medusajs/types';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { Field } from '@/components/flow/Field';
import { updateCustomer } from '@/lib/data/customer';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { ProfileDetailsFormData, profileDetailsSchema } from './schema';

interface Props {
  defaultValues: ProfileDetailsFormData;
  handleClose?: () => void;
}

export const ProfileDetailsForm: FC<Props> = ({ defaultValues, handleClose }) => {
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const {
    handleSubmit,
    register,
    formState: { errors, isSubmitting }
  } = useForm<ProfileDetailsFormData>({ resolver: zodResolver(profileDetailsSchema), defaultValues });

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
        <Field label="First name" required autoComplete="given-name" error={errors.firstName?.message} {...register('firstName')} />
        <Field label="Last name" required autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
      </div>
      <Field label="Phone" type="tel" required autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
      <Field label="Email" readOnly hint="To change your email, please contact us." {...register('email')} />
      <div role="alert">{error ? <p className="alert-line alert-error">{error}</p> : null}</div>
      <div className="flex gap-3">
        <button type="submit" className="btn btn-primary" disabled={isSubmitting} data-testid="profile-details-form-submit-button">
          Save
        </button>
        <button type="button" className="btn btn-secondary" onClick={handleClose}>
          Cancel
        </button>
      </div>
    </form>
  );
};
