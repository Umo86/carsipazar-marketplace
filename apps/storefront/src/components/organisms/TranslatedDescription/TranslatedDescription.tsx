'use client';

import { useId, useState } from 'react';

import { useT } from '@/components/providers/Locale/LocaleProvider';

/**
 * The product description when it was translated automatically. Shows the translation, with a small grey line under it:
 * "Translated automatically from Turkish · Show original". The button swaps the text for the shop's own, in place.
 * Both texts arrive already sanitised from the server.
 */
export const TranslatedDescription = ({
  translatedHtml,
  originalHtml,
  from,
  to
}: {
  translatedHtml: string;
  originalHtml: string;
  from: 'en' | 'tr';
  to: 'en' | 'tr';
}) => {
  const { t } = useT();
  const [showOriginal, setShowOriginal] = useState(false);
  const id = useId();
  return (
    <>
      <div
        id={id}
        lang={showOriginal ? from : to}
        className="product-details"
        data-testid="product-description-text"
        dangerouslySetInnerHTML={{ __html: showOriginal ? originalHtml : translatedHtml }}
      />
      <p className="mt-3 text-[13px] leading-5 text-[#5f5f5f] md:text-[14px]" data-testid="auto-translated-note">
        <span>{showOriginal ? t('product.originalText') : t('product.autoTranslated')}</span>
        <span aria-hidden="true"> · </span>
        <button
          type="button"
          className="underline underline-offset-4"
          aria-expanded={showOriginal}
          aria-controls={id}
          onClick={() => setShowOriginal((v) => !v)}
          data-testid="auto-translated-toggle"
        >
          {showOriginal ? t('product.showTranslation') : t('product.showOriginal')}
        </button>
      </p>
    </>
  );
};
