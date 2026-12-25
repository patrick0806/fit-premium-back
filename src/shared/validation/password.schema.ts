import { z } from 'zod';

/** Every new password, at sign-up and at reset. */
export const newPasswordSchema = z.string().min(8).max(100);
