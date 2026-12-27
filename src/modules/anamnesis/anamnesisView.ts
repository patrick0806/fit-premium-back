import type { studentAnamneses } from '@config/database/schema';

export const toRecords = (rows: (typeof studentAnamneses.$inferSelect)[]) => ({
  records: rows.map((row) => ({
    id: row.id,
    version: row.version,
    requestedAt: row.requestedAt.toISOString(),
    answeredAt: row.answeredAt?.toISOString() ?? null,
    answers: row.answers,
  })),
});
