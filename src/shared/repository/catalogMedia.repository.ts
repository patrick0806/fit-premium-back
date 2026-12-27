import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  catalogRemovedKeys,
  exerciseMedia,
  exercises,
  type ExerciseMedia,
} from '@config/database/schema';

export type CatalogAnimation = Omit<
  ExerciseMedia,
  'createdAt' | 'hasThumbnail'
>;

/** The files of the platform catalog, for the seed. */
@Injectable()
export class CatalogMediaRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async targets() {
    const rows = await this.db
      .select({
        id: exercises.id,
        key: exercises.catalogKey,
        mediaId: exercises.mediaId,
        curatedAt: exercises.curatedAt,
      })
      .from(exercises)
      .where(
        and(isNull(exercises.organizationId), isNotNull(exercises.catalogKey)),
      );
    const removed = await this.db.select().from(catalogRemovedKeys);
    return {
      exercises: new Map(rows.map((row) => [row.key as string, row])),
      removedKeys: new Set(removed.map((row) => row.key)),
    };
  }

  /**
   * Under the lock of the catalog, and only if the exercise still has no file
   * and was not edited meanwhile.
   */
  attach(exerciseId: string, media: CatalogAnimation): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext('premiumfit:catalog'))`,
      );
      const [free] = await tx
        .select({ id: exercises.id })
        .from(exercises)
        .where(
          and(
            eq(exercises.id, exerciseId),
            isNull(exercises.organizationId),
            isNull(exercises.mediaId),
            isNull(exercises.curatedAt),
          ),
        )
        .for('update');
      if (!free) return false;
      await tx.insert(exerciseMedia).values(media);
      await tx
        .update(exercises)
        .set({ mediaId: media.id, updatedAt: new Date() })
        .where(eq(exercises.id, exerciseId));
      return true;
    });
  }
}
