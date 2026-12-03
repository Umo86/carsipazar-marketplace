import { z } from 'zod';

import { validPhone } from '@/lib/flow';
import type { Translator } from '@/lib/i18n/translate';

export const makeProfileDetailsSchema = ({ t }: Pick<Translator, 't'>) =>
  z.object({
    firstName: z.string().trim().min(1, t('val.firstName')),
    lastName: z.string().trim().min(1, t('val.lastName')),
    phone: z.string().trim().min(1, t('val.phone')).refine(validPhone, t('val.phoneFormatShort')),
    email: z.string()
  });

export type ProfileDetailsFormData = z.infer<ReturnType<typeof makeProfileDetailsSchema>>;
