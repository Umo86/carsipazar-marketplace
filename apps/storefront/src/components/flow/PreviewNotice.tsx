import { PREVIEW_MODE } from '@/lib/flow';
import { getMessages } from '@/lib/i18n/server';

/** Slim notice above the header while the site shows sample shops and products. */
export function PreviewNotice({ locale }: { locale: string }) {
  if (!PREVIEW_MODE) return null;
  return (
    <div className="preview-notice" data-testid="preview-notice">
      {getMessages(locale).t('preview.notice')}
    </div>
  );
}
