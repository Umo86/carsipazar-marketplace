'use client';

import { FC, useState } from 'react';

import { HttpTypes } from '@medusajs/types';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { Field } from '@/components/flow/Field';
import { addCustomerAddress, updateCustomerAddress } from '@/lib/data/customer';
import { normalisePostcode } from '@/lib/flow';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { AddressFormData, addressSchema } from './schema';

interface Props {
  defaultValues?: AddressFormData;
  regions: HttpTypes.StoreRegion[];
  handleClose?: () => void;
}

export const emptyDefaultAddressValues = {
  addressName: '',
  firstName: '',
  lastName: '',
  address: '',
  city: '',
  countryCode: 'gb',
  postalCode: '',
  company: '',
  province: '',
  phone: '',
  metadata: {}
};

export const AddressForm: FC<Props> = ({ defaultValues, regions, handleClose }) => {
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const {
    handleSubmit,
    register,
    formState: { errors, isSubmitting }
  } = useForm<AddressFormData>({ resolver: zodResolver(addressSchema), defaultValues: defaultValues || emptyDefaultAddressValues });

  const countries = regions.flatMap(r => r.countries ?? []);

  const submit = async (data: AddressFormData) => {
    const formData = new FormData();
    formData.append('addressId', data.addressId || '');
    formData.append('address_name', data.addressName);
    formData.append('first_name', data.firstName);
    formData.append('last_name', data.lastName);
    formData.append('address_1', data.address);
    formData.append('address_2', '');
    formData.append('province', data.province || '');
    formData.append('city', data.city);
    formData.append('country_code', data.countryCode);
    formData.append('postal_code', normalisePostcode(data.postalCode) || data.postalCode);
    formData.append('company', data.company || '');
    formData.append('phone', data.phone);

    const res = data.addressId ? await updateCustomerAddress(formData) : await addCustomerAddress(formData);
    if (!res.success) {
      setError('We could not save this address. Please check it and try again.');
      return;
    }
    setError(null);
    router.refresh();
    handleClose?.();
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5" data-testid="address-form">
      <p className="text-soft">Fields marked * are required.</p>
      <Field label="Address name" required error={errors.addressName?.message} data-testid="address-form-address-name-input" {...register('addressName')} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name" required autoComplete="given-name" error={errors.firstName?.message} data-testid="address-form-first-name-input" {...register('firstName')} />
        <Field label="Last name" required autoComplete="family-name" error={errors.lastName?.message} data-testid="address-form-last-name-input" {...register('lastName')} />
      </div>
      <Field label="Company (optional)" autoComplete="organization" {...register('company')} data-testid="address-form-company-input" />
      <Field label="Address" required autoComplete="address-line1" error={errors.address?.message} data-testid="address-form-address-input" {...register('address')} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Town or city" required autoComplete="address-level2" error={errors.city?.message} data-testid="address-form-city-input" {...register('city')} />
        <Field label="County (optional)" autoComplete="address-level1" {...register('province')} data-testid="address-form-province-input" />
        <Field label="Postcode" required autoComplete="postal-code" error={errors.postalCode?.message} data-testid="address-form-postal-code-input" {...register('postalCode')} />
        <div className="field">
          <label htmlFor="addr-country" className="field-label">
            Country
          </label>
          <select id="addr-country" className="field-input" data-testid="address-form-country-select" {...register('countryCode')}>
            {countries.map(c => (
              <option key={c?.iso_2} value={c?.iso_2}>
                {c?.display_name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <Field label="Phone" type="tel" required autoComplete="tel" error={errors.phone?.message} data-testid="address-form-phone-input" {...register('phone')} />
      <div role="alert">{error ? <p className="alert-line alert-error" data-testid="address-form-error">{error}</p> : null}</div>
      <div className="flex gap-3">
        <button type="submit" className="btn btn-primary" disabled={isSubmitting} data-testid="address-form-submit-button">
          Save address
        </button>
        <button type="button" className="btn btn-secondary" onClick={handleClose}>
          Cancel
        </button>
      </div>
    </form>
  );
};
