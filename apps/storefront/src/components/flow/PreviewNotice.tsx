import { PREVIEW_MODE, PREVIEW_SENTENCE } from '@/lib/flow';

/** Slim notice above the header while the site shows sample shops and products. */
export function PreviewNotice() {
  if (!PREVIEW_MODE) return null;
  return (
    <div className="preview-notice" data-testid="preview-notice">
      {PREVIEW_SENTENCE}
    </div>
  );
}
