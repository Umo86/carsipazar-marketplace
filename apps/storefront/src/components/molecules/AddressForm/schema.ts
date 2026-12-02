import { z } from 'zod';

import { normalisePostcode, validPhone } from '@/lib/flow';

export const addressSchema = z.object({
  addressId: z.string().optional(),
  addressName: z.string().trim().min(1, 'Give this address a name, for example Home'),
  firstName: z.string().trim().min(1, 'Enter a first name'),
  lastName: z.string().trim().min(1, 'Enter a last name'),
  address: z.string().trim().min(1, 'Enter the address'),
  city: z.string().trim().min(1, 'Enter the town or city'),
  countryCode: z.string().min(1, 'Choose a country'),
  postalCode: z.string().trim().min(1, 'Enter the postcode').refine(v => !!normalisePostcode(v), 'Enter a valid UK postcode, for example SW1A 1AA'),
  company: z.string().optional(),
  province: z.string().optional(),
  phone: z.string().trim().min(1, 'Enter a phone number').refine(validPhone, 'Enter a phone number with 10 to 15 digits'),
  metadata: z.record(z.string(), z.any()).optional()
});

export type AddressFormData = z.infer<typeof addressSchema>;
