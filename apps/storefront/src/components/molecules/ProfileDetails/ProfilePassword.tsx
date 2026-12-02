'use client';

import { useState } from 'react';

import { HttpTypes } from '@medusajs/types';

import { sendResetPasswordEmail } from '@/lib/data/customer';
import { EMAIL_ENABLED } from '@/lib/flow';

export const ProfilePassword = ({ user }: { user: HttpTypes.StoreCustomer }) => {
  const [state, setState] = useState<'idle' | 'sent' | 'failed'>('idle');

  return (
    <section className="mt-12" aria-labelledby="password-heading">
      <h2 id="password-heading" className="heading-sm">
        Password
      </h2>
      {EMAIL_ENABLED ? (
        <div className="mt-4">
          <p className="text-soft">We will email you a link to choose a new password.</p>
          <button
            type="button"
            className="btn btn-secondary mt-4"
            onClick={async () => setState((await sendResetPasswordEmail(user.email)).success ? 'sent' : 'failed')}
          >
            Send me a reset link
          </button>
          <div role="status" className="mt-3 text-[14px]">
            {state === 'sent' ? 'A reset link is on its way.' : state === 'failed' ? 'We could not send the link. Please try again.' : null}
          </div>
        </div>
      ) : (
        <p className="alert-line mt-4" data-testid="password-change-off">
          Password reset by email is not switched on yet.
        </p>
      )}
    </section>
  );
};
