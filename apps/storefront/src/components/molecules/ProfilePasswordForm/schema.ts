import { z } from 'zod';

import type { Translator } from '@/lib/i18n/translate';

export const makeProfilePasswordSchema = ({ t }: Pick<Translator, 't'>) =>
  z
    .object({
      newPassword: z
        .string()
        .min(8, t('val.pwMin'))
        .regex(/\p{Ll}/u, t('val.pwLower'))
        .regex(/\p{Lu}/u, t('val.pwUpper'))
        .regex(/[0-9]/, t('val.pwNumber'))
        .regex(/[^\p{L}\p{N}\s]/u, t('val.pwSymbol')),
      confirmPassword: z.string().min(1, t('val.repeatPassword'))
    })
    .refine(v => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: t('val.pwMismatch') });

export type ProfilePasswordFormData = z.infer<ReturnType<typeof makeProfilePasswordSchema>>;
