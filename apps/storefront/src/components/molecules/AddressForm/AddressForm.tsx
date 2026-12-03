'use client';

import { FC, useMemo, useState } from 'react';

import { HttpTypes } from '@medusajs/types';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { Field } from '@/components/flow/Field';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { countryName } from '@/lib/i18n/catalogue';
import { addCustomerAddress, updateCustomerAddress } from '@/lib/data/customer';
import { normalisePostcode } from '@/lib/flow';
import { zodResolver } from '@/lib/forms/zod-resolver';

import { AddressFormData, makeAddressSchema } from './schema';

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
  const tr = useT();
  const { t, locale } = tr;
  const schema = useMemo(() => makeAddressSchema(tr), [tr]);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const {
    handleSubmit,
    register,
    formState: { errors, isSubmitting }
  } = useForm<AddressFormData>({ resolver: zodResolver(schema), defaultValues: defaultValues || emptyDefaultAddressValues });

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
      setError(t('account.addrSaveFailed'));
      return;
    }
    setError(null);
    router.refresh();
    handleClose?.();
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5" data-testid="address-form">
      <p className="text-soft">{t('checkout.required')}</p>
      <Field label={t('account.addrName')} required error={errors.addressName?.message} data-testid="address-form-address-name-input" {...register('addressName')} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('checkout.firstName')} required autoComplete="given-name" error={errors.firstName?.message} data-testid="address-form-first-name-input" {...register('firstName')} />
        <Field label={t('checkout.lastName')} required autoComplete="family-name" error={errors.lastName?.message} data-testid="address-form-last-name-input" {...register('lastName')} />
      </div>
      <Field label={t('checkout.company')} autoComplete="organization" {...register('company')} data-testid="address-form-company-input" />
      <Field label={t('checkout.address')} required autoComplete="address-line1" error={errors.address?.message} data-testid="address-form-address-input" {...register('address')} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('checkout.city')} required autoComplete="address-level2" error={errors.city?.message} data-testid="address-form-city-input" {...register('city')} />
        <Field label={t('checkout.county')} autoComplete="address-level1" {...register('province')} data-testid="address-form-province-input" />
        <Field label={t('checkout.postcode')} required autoComplete="postal-code" error={errors.postalCode?.message} data-testid="address-form-postal-code-input" {...register('postalCode')} />
        <div className="field">
          <label htmlFor="addr-country" className="field-label">
            {t('checkout.country')}
          </label>
          <select id="addr-country" className="field-input" data-testid="address-form-country-select" {...register('countryCode')}>
            {countries.map(c => (
              <option key={c?.iso_2} value={c?.iso_2}>
                {countryName(locale, c?.iso_2 || '', c?.display_name || '')}
              </option>
            ))}
          </select>
        </div>
      </div>
      <Field label={t('checkout.phone')} type="tel" required autoComplete="tel" error={errors.phone?.message} data-testid="address-form-phone-input" {...register('phone')} />
      <div role="alert">{error ? <p className="alert-line alert-error" data-testid="address-form-error">{error}</p> : null}</div>
      <div className="flex gap-3">
        <button type="submit" className="btn btn-primary" disabled={isSubmitting} data-testid="address-form-submit-button">
          {t('account.saveAddress')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={handleClose}>
          {t('common.cancel')}
        </button>
      </div>
    </form>
  );
};
