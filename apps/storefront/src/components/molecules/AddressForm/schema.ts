import { z } from 'zod';

import { normalisePostcode, validPhone } from '@/lib/flow';
import type { Translator } from '@/lib/i18n/translate';

export const makeAddressSchema = ({ t }: Pick<Translator, 't'>) =>
  z.object({
    addressId: z.string().optional(),
    addressName: z.string().trim().min(1, t('val.addrName')),
    firstName: z.string().trim().min(1, t('val.addrFirst')),
    lastName: z.string().trim().min(1, t('val.addrLast')),
    address: z.string().trim().min(1, t('val.addrAddress')),
    city: z.string().trim().min(1, t('val.addrCity')),
    countryCode: z.string().min(1, t('val.addrCountry')),
    postalCode: z.string().trim().min(1, t('val.addrPostcode')).refine(v => !!normalisePostcode(v), t('checkout.err.postcode')),
    company: z.string().optional(),
    province: z.string().optional(),
    phone: z.string().trim().min(1, t('checkout.err.phone')).refine(validPhone, t('val.phoneFormatShort')),
    metadata: z.record(z.string(), z.any()).optional()
  });

export type AddressFormData = z.infer<ReturnType<typeof makeAddressSchema>>;
