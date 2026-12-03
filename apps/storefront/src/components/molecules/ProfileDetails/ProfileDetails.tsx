'use client';

import { useState } from 'react';

import { HttpTypes } from '@medusajs/types';

import { useT } from '@/components/providers/Locale/LocaleProvider';
import { ProfileDetailsForm } from '../ProfileDetailsForm/ProfileDetailsForm';

export const ProfileDetails = ({ user }: { user: HttpTypes.StoreCustomer }) => {
  const { t } = useT();
  const [editing, setEditing] = useState(false);

  return (
    <section aria-labelledby="profile-details-heading" data-testid="profile-details-header">
      <div className="flex items-center justify-between gap-4">
        <h2 id="profile-details-heading" className="heading-sm" data-testid="profile-details-heading">
          {t('account.profileDetails')}
        </h2>
        {!editing && (
          <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)} data-testid="profile-edit-button">
            {t('account.editDetails')}
          </button>
        )}
      </div>
      {editing ? (
        <ProfileDetailsForm
          handleClose={() => setEditing(false)}
          defaultValues={{ firstName: user.first_name || '', lastName: user.last_name || '', phone: user.phone || '', email: user.email || '' }}
        />
      ) : (
        <dl className="mt-4 divide-y divide-line border-y border-line" data-testid="profile-details-info">
          {[
            [t('account.name'), `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim(), 'name'],
            [t('auth.email'), user.email, 'email'],
            [t('checkout.phone'), user.phone || t('account.notAdded'), 'phone']
          ].map(([k, v, id]) => (
            <div key={id} className="grid gap-1 py-4 sm:grid-cols-[180px_1fr]" data-testid={`profile-${id}`}>
              <dt className="text-soft">{k}</dt>
              <dd data-testid={`profile-${id}-value`}>{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
};
