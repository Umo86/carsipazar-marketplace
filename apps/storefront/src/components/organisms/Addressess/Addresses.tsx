'use client';

import { useState } from 'react';

import { HttpTypes } from '@medusajs/types';
import { useRouter } from 'next/navigation';

import { useT } from '@/components/providers/Locale/LocaleProvider';
import { countryName } from '@/lib/i18n/catalogue';
import { AddressForm, emptyDefaultAddressValues } from '@/components/molecules/AddressForm/AddressForm';
import { AddressFormData } from '@/components/molecules/AddressForm/schema';
import { deleteCustomerAddress } from '@/lib/data/customer';

export const Addresses = ({ user, regions }: { user: HttpTypes.StoreCustomer; regions: HttpTypes.StoreRegion[] }) => {
  const { t, locale } = useT();
  const [formOpen, setFormOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [values, setValues] = useState<AddressFormData | null>(null);
  const router = useRouter();
  const countries = regions.flatMap(r => r.countries);
  const addresses = user.addresses ?? [];

  const edit = (id: string) => {
    const a = addresses.find(x => x.id === id);
    if (!a) return;
    setValues({
      addressId: id,
      addressName: a.address_name || '',
      firstName: a.first_name || '',
      lastName: a.last_name || '',
      address: a.address_1 || '',
      city: a.city || '',
      countryCode: a.country_code || 'gb',
      postalCode: a.postal_code || '',
      company: a.company || '',
      province: a.province || '',
      phone: a.phone || user.phone || ''
    });
    setFormOpen(true);
  };
  const add = () => {
    setValues(emptyDefaultAddressValues);
    setConfirmDelete(null);
    setFormOpen(true);
  };
  const remove = async (id: string) => {
    await deleteCustomerAddress(id);
    setConfirmDelete(null);
    router.refresh();
  };

  return (
    <div data-testid="addresses-container">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="heading-lg" data-testid="addresses-heading">
          {t('account.addresses')}
        </h1>
        {addresses.length > 0 && addresses.length < 6 && !formOpen ? (
          <button type="button" className="btn btn-secondary" onClick={add} data-testid="addresses-add-button">
            {t('account.addAddress')}
          </button>
        ) : null}
      </div>

      {formOpen ? (
        <section className="mt-8 max-w-[560px]" aria-labelledby="addr-form-title">
          <h2 id="addr-form-title" className="heading-sm mb-4">
            {values?.addressId ? t('account.editAddress', { name: values.addressName || t('account.addressWord') }) : t('account.newAddress')}
          </h2>
          <AddressForm regions={regions} defaultValues={values || emptyDefaultAddressValues} handleClose={() => setFormOpen(false)} />
        </section>
      ) : addresses.length === 0 ? (
        <div className="mt-8" data-testid="addresses-empty-state">
          <p className="heading-sm" data-testid="addresses-empty-heading">
            {t('account.noAddresses')}
          </p>
          <p className="mt-2 text-soft" data-testid="addresses-empty-description">
            {t('account.noAddressesText')}
          </p>
          <button type="button" className="btn btn-primary mt-6" onClick={add} data-testid="addresses-add-button">
            {t('account.addAddress')}
          </button>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line" data-testid="addresses-list">
          {addresses.map(a => (
            <li key={a.id} className="flex flex-wrap items-start justify-between gap-4 py-5" data-testid={`address-card-${a.id}`}>
              <div>
                <p className="heading-xs">{a.address_name}</p>
                <p className="text-soft">
                  {a.first_name} {a.last_name}
                  {a.company ? `, ${a.company}` : ''}
                </p>
                <p className="text-soft">
                  {a.address_1}, {a.city}
                  {a.province ? `, ${a.province}` : ''}, {a.postal_code}, {countryName(locale, a.country_code, countries.find(c => c?.iso_2 === a.country_code)?.display_name || a.country_code?.toUpperCase())}
                </p>
                <p className="text-soft">{a.phone || user.phone}</p>
              </div>
              <div className="flex items-center gap-3">
                {confirmDelete === a.id ? (
                  <>
                    <span className="text-[14px]">{t('account.deleteQ')}</span>
                    <button type="button" className="btn btn-primary" onClick={() => remove(a.id)} data-testid="address-delete-confirm-button">
                      {t('common.delete')}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(null)}>
                      {t('common.cancel')}
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn btn-secondary" onClick={() => edit(a.id)} data-testid={`address-edit-button-${a.id}`}>
                      {t('checkout.edit')}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(a.id)} data-testid={`address-delete-button-${a.id}`}>
                      {t('common.delete')}
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
