import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { authRefreshTokenFamilies } from '@config/database/schema';
import type { Transaction } from './trainingPlanRows';

/**
 * Ends every session of a subject, on any device. In a transaction, so it only
 * happens together with the change that asks for it.
 */
export const revokeSessionsOf = async (
  executor: NodePgDatabase | Transaction,
  subject: string,
): Promise<void> => {
  await executor
    .update(authRefreshTokenFamilies)
    .set({ revoked: true })
    .where(eq(authRefreshTokenFamilies.userId, subject));
};
