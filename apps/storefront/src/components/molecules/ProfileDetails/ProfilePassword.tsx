'use client';

import { useState } from 'react';

import { HttpTypes } from '@medusajs/types';

import { useT } from '@/components/providers/Locale/LocaleProvider';
import { sendResetPasswordEmail } from '@/lib/data/customer';
import { EMAIL_ENABLED } from '@/lib/flow';

export const ProfilePassword = ({ user }: { user: HttpTypes.StoreCustomer }) => {
  const { t } = useT();
  const [state, setState] = useState<'idle' | 'sent' | 'failed'>('idle');

  return (
    <section className="mt-12" aria-labelledby="password-heading">
      <h2 id="password-heading" className="heading-sm">
        {t('auth.password')}
      </h2>
      {EMAIL_ENABLED ? (
        <div className="mt-4">
          <p className="text-soft">{t('account.pwEmailIntro')}</p>
          <button
            type="button"
            className="btn btn-secondary mt-4"
            onClick={async () => setState((await sendResetPasswordEmail(user.email)).success ? 'sent' : 'failed')}
          >
            {t('account.sendMeReset')}
          </button>
          <div role="status" className="mt-3 text-[14px]">
            {state === 'sent' ? t('account.resetOnItsWay') : state === 'failed' ? t('account.resetSendFailed') : null}
          </div>
        </div>
      ) : (
        <p className="alert-line mt-4" data-testid="password-change-off">
          {t('auth.resetOff')}
        </p>
      )}
    </section>
  );
};
