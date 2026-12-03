import { z } from 'zod';

import type { Translator } from '@/lib/i18n/translate';

export const makeForgotPasswordSchema = ({ t }: Pick<Translator, 't'>) =>
  z.object({
    email: z.string().trim().min(1, t('val.email')).email(t('val.emailFormat'))
  });
export type ForgotPasswordFormData = z.infer<ReturnType<typeof makeForgotPasswordSchema>>;
