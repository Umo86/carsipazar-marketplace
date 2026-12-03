import Link from 'next/link';

import { getMessages } from '@/lib/i18n/server';

export function ReturnsUnavailable({ locale }: { locale: string }) {
  const { t } = getMessages(locale);
  return (
    <div data-testid="returns-unavailable">
      <h1 className="heading-lg" data-testid="returns-heading">
        {t('account.returns')}
      </h1>
      <p className="mt-3 max-w-prose text-soft">{t('account.returnsUnavailable')}</p>
      <Link href={`/${locale}/help/returns`} className="btn btn-secondary mt-6">
        {t('account.readReturns')}
      </Link>
    </div>
  );
}
