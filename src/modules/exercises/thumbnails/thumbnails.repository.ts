import { and, asc, eq, gt } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  exerciseMedia,
  MediaKind,
  MediaStatus,
  type ExerciseMedia,
} from '@config/database/schema';

export class ThumbnailsRepository {
  constructor(private readonly db: NodePgDatabase) {}

  /** Still images without the small version, of every owner, after `after`. */
  pending(after: string, limit: number): Promise<ExerciseMedia[]> {
    return this.db
      .select()
      .from(exerciseMedia)
      .where(
        and(
          eq(exerciseMedia.kind, MediaKind.IMAGE),
          eq(exerciseMedia.status, MediaStatus.READY),
          eq(exerciseMedia.hasThumbnail, false),
          gt(exerciseMedia.id, after),
        ),
      )
      .orderBy(asc(exerciseMedia.id))
      .limit(limit);
  }

  async markDone(mediaId: string): Promise<void> {
    await this.db
      .update(exerciseMedia)
      .set({ hasThumbnail: true })
      .where(eq(exerciseMedia.id, mediaId));
  }
}
