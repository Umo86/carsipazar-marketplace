import { z } from 'zod';

export const profilePasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[a-z]/, 'Password needs a lowercase letter')
      .regex(/[A-Z]/, 'Password needs an uppercase letter')
      .regex(/[0-9]/, 'Password needs a number')
      .regex(/[^A-Za-z0-9\s]/, 'Password needs a symbol'),
    confirmPassword: z.string().min(1, 'Repeat your new password')
  })
  .refine(v => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'The two passwords do not match' });

export type ProfilePasswordFormData = z.infer<typeof profilePasswordSchema>;
