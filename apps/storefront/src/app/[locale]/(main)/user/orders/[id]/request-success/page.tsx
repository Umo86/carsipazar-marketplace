import type { Metadata } from 'next';

import { AccountShell } from '@/components/flow/AccountShell';
import { ReturnsUnavailable } from '@/components/flow/ReturnsUnavailable';

export const metadata: Metadata = { title: 'Returns', robots: { index: false, follow: false } };

export default function RequestSuccessPage() {
  return (
    <AccountShell>
      <ReturnsUnavailable />
    </AccountShell>
  );
}
