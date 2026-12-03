import { z } from 'zod';

import type { Translator } from '@/lib/i18n/translate';

export const makeLoginFormSchema = ({ t }: Pick<Translator, 't'>) =>
  z.object({
    email: z.string().trim().min(1, t('val.email')).email(t('val.emailFormat')),
    password: z.string().min(1, t('val.password'))
  });

export type LoginFormData = z.infer<ReturnType<typeof makeLoginFormSchema>>;
