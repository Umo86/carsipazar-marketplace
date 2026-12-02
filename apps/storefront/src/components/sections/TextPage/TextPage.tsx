import { ReactNode } from 'react';

import Link from 'next/link';

import { BUSINESS, BUSINESS_LABELS, LAST_UPDATED } from '@/data/business';
import { SITE_NAME } from '@/lib/site';

/** A business detail, or a visible marker while it is still empty. */
export const Biz = ({ field }: { field: keyof typeof BUSINESS }) => {
  const value = BUSINESS[field];
  return value ? (
    <>{value}</>
  ) : (
    <mark className="bg-mist px-1 text-ink" data-testid="biz-marker">{`[to be added: ${BUSINESS_LABELS[field]}]`}</mark>
  );
};

export type TextSection = { id: string; title: string; body: ReactNode };

/**
 * Shared layout for help and legal pages: a readable column (about 70 characters a line),
 * contents list with anchors, the draft notice, the last-updated date, print-friendly.
 */
export const TextPage = ({
  locale,
  title,
  intro,
  sections,
  crumb
}: {
  locale: string;
  title: string;
  intro?: ReactNode;
  sections: TextSection[];
  crumb?: { label: string; path: string };
}) => (
  <main id="main-content" className="wrap py-6 md:py-10 print:py-0" data-testid="text-page">
    <nav aria-label="Breadcrumb" className="mb-4 text-[13px] text-soft print:hidden">
      <ol className="flex flex-wrap gap-x-2">
        <li className="flex items-center gap-2">
          <Link href={`/${locale}`} className="inline-flex min-h-[28px] items-center hover:underline underline-offset-4">Home</Link>
          <span aria-hidden="true">/</span>
        </li>
        {crumb ? (
          <li className="flex items-center gap-2">
            <Link href={`/${locale}${crumb.path}`} className="inline-flex min-h-[28px] items-center hover:underline underline-offset-4">{crumb.label}</Link>
            <span aria-hidden="true">/</span>
          </li>
        ) : null}
        <li className="flex min-h-[28px] items-center">
          <span aria-current="page" className="text-ink">{title}</span>
        </li>
      </ol>
    </nav>
    <div className="max-w-[70ch]">
      <h1 className="heading-lg">{title}</h1>
      <p className="mt-3 border border-line-strong bg-mist px-4 py-2 text-[14px]" data-testid="draft-notice">
        Draft. This page still needs the business&apos;s details and a legal review before launch.
      </p>
      <p className="mt-3 text-[13px] text-soft">Last updated {LAST_UPDATED}</p>
      {intro ? <div className="mt-6 text-[17px] leading-7">{intro}</div> : null}
      {sections.length > 2 ? (
        <nav aria-label="On this page" className="mt-6 border-y border-line py-4 print:hidden">
          <ul className="flex flex-col gap-1 text-[15px]">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="underline underline-offset-4">{s.title}</a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <div className="mt-8 flex flex-col gap-10 text-[16px] leading-7 [&_a]:underline [&_a]:underline-offset-4 [&_li]:mt-1 [&_p+p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
        {sections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <h2 className="heading-md mb-3">{s.title}</h2>
            {s.body}
          </section>
        ))}
      </div>
    </div>
  </main>
);

export const siteName = SITE_NAME;
