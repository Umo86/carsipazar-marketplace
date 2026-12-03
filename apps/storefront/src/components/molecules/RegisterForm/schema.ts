import { z } from 'zod';

import { validPhone } from '@/lib/flow';
import type { Translator } from '@/lib/i18n/translate';

// Case checks use Unicode classes so Turkish letters count as letters (not as symbols).
export const makeRegisterFormSchema = ({ t }: Pick<Translator, 't'>) =>
  z.object({
    firstName: z.string().trim().min(1, t('val.firstName')).max(50, t('val.firstNameMax')),
    lastName: z.string().trim().min(1, t('val.lastName')).max(50, t('val.lastNameMax')),
    email: z.string().trim().min(1, t('val.email')).email(t('val.emailFormat')).max(60, t('val.emailMax')),
    password: z
      .string()
      .min(1, t('val.choosePassword'))
      .min(8, t('val.pwMin'))
      .max(64, t('val.pwMax'))
      .regex(/\p{Ll}/u, t('val.pwLower'))
      .regex(/\p{Lu}/u, t('val.pwUpper'))
      .regex(/[0-9]/, t('val.pwNumber'))
      .regex(/[^\p{L}\p{N}\s]/u, t('val.pwSymbol')),
    phone: z.string().trim().min(1, t('val.phone')).refine(validPhone, t('val.phoneFormat'))
  });

export type RegisterFormData = z.infer<ReturnType<typeof makeRegisterFormSchema>>;
