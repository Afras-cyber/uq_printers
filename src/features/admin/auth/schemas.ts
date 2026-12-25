import { z } from "zod";

// Error messages are keys under `validation` in messages/en.json.
export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "emailRequired").pipe(z.email("loginEmailInvalid")),
  password: z.string().min(1, "passwordRequired").max(200),
  next: z.string().max(500).optional(),
});

export const totpSchema = z.object({
  code: z
    .string()
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{6}$/, "totpInvalid")),
  next: z.string().max(500).optional(),
});

export const confirmTotpSchema = totpSchema.extend({ factorId: z.uuid() });

export type SignInInput = z.input<typeof signInSchema>;
export type SignInValues = z.output<typeof signInSchema>;
export type TotpInput = z.input<typeof totpSchema>;
export type TotpValues = z.output<typeof totpSchema>;

export const MIN_PASSWORD = 12; // same as `pnpm seed:admin`

export const setPasswordSchema = z
  .object({
    token: z.string().min(1).max(200),
    password: z.string().min(MIN_PASSWORD, "passwordShort").max(72, "tooLong"), // bcrypt limit
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "passwordMismatch" });
