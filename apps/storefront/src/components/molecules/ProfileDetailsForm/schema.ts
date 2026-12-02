import { z } from 'zod';

import { validPhone } from '@/lib/flow';

export const profileDetailsSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter your first name'),
  lastName: z.string().trim().min(1, 'Enter your last name'),
  phone: z.string().trim().min(1, 'Enter your phone number').refine(validPhone, 'Enter a phone number with 10 to 15 digits'),
  email: z.string()
});

export type ProfileDetailsFormData = z.infer<typeof profileDetailsSchema>;
