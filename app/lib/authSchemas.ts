import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Enter a valid email address.' }));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, { error: 'Enter your password.' }).max(200),
});

export const signupSchema = z.object({
  name: z.string().trim().max(100).optional().transform((v) => v || undefined),
  email,
  // bcrypt only uses the first 72 bytes, so cap the length there.
  password: z
    .string()
    .min(8, { error: 'Use at least 8 characters.' })
    .refine((p) => new TextEncoder().encode(p).length <= 72, {
      error: 'Use at most 72 characters.',
    }),
});
