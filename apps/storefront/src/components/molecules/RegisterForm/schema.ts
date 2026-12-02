import { z } from 'zod';

import { validPhone } from '@/lib/flow';

export const registerFormSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter your first name').max(50, 'First name must be 50 characters or fewer'),
  lastName: z.string().trim().min(1, 'Enter your last name').max(50, 'Last name must be 50 characters or fewer'),
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email address').max(60, 'Email must be 60 characters or fewer'),
  password: z
    .string()
    .min(1, 'Choose a password')
    .min(8, 'Password must be at least 8 characters')
    .max(64, 'Password must be 64 characters or fewer')
    .regex(/[a-z]/, 'Password needs a lowercase letter')
    .regex(/[A-Z]/, 'Password needs an uppercase letter')
    .regex(/[0-9]/, 'Password needs a number')
    .regex(/[^A-Za-z0-9\s]/, 'Password needs a symbol'),
  phone: z.string().trim().min(1, 'Enter your phone number').refine(validPhone, 'Enter a phone number with 10 to 15 digits, for example 07700 900123')
});

export type RegisterFormData = z.infer<typeof registerFormSchema>;
