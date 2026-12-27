import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, inArray, isNull, lt, notExists, or, sum } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  exerciseMedia,
  exercises,
  MediaStatus,
  organizations,
  trainingExercises,
  trainingSessionExercises,
  trainingSessions,
  TrainingSessionStatus,
  type ExerciseMedia,
} from '@config/database/schema';
import { sessionDay } from '@shared/training/sessionDay';

export type NewMedia = Pick<
  ExerciseMedia,
  'id' | 'kind' | 'contentType' | 'size' | 'status'
> &
  Partial<Pick<ExerciseMedia, 'hasThumbnail' | 'isAnimation'>>;

export interface MediaReservation {
  outcome: 'saved' | 'storage_full' | 'no_organization';
  /** Records removed for being unused; their files are to be deleted. */
  unused: ExerciseMedia[];
}

export interface LockedMedia {
  media: ExerciseMedia;
  markReady: () => Promise<void>;
  remove: () => Promise<void>;
}

type Transaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

/** `null` is the platform catalog. */
const ownedBy = (organizationId: string | null) =>
  organizationId
    ? eq(exerciseMedia.organizationId, organizationId)
    : isNull(exerciseMedia.organizationId);

const own = (organizationId: string | null, mediaId: string) =>
  and(ownedBy(organizationId), eq(exerciseMedia.id, mediaId));

@Injectable()
export class ExerciseMediaRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** A verified file of the organization or of the platform catalog. */
  async findVisible(
    organizationId: string,
    mediaId: string,
  ): Promise<ExerciseMedia | null> {
    const [row] = await this.db
      .select()
      .from(exerciseMedia)
      .where(
        and(
          eq(exerciseMedia.id, mediaId),
          eq(exerciseMedia.status, MediaStatus.READY),
          or(
            isNull(exerciseMedia.organizationId),
            eq(exerciseMedia.organizationId, organizationId),
          ),
        ),
      );
    return row ?? null;
  }

  /** A verified file of the platform catalog. */
  async findPlatform(mediaId: string): Promise<ExerciseMedia | null> {
    const [row] = await this.db
      .select()
      .from(exerciseMedia)
      .where(
        and(own(null, mediaId), eq(exerciseMedia.status, MediaStatus.READY)),
      );
    return row ?? null;
  }

  /**
   * Removes the unused records and adds the new one if it fits in `limit`, with
   * the organization locked so simultaneous uploads cannot both take the last space.
   */
  reserve(
    organizationId: string,
    media: NewMedia,
    { before, limit }: { before: Date; limit: number },
  ): Promise<MediaReservation> {
    return this.db.transaction(async (tx) => {
      const [organization] = await tx
        .select({ id: organizations.id })
        .from(organizations)
        .where(eq(organizations.id, organizationId))
        .for('no key update');
      if (!organization) return { outcome: 'no_organization', unused: [] };

      const unused = await this.deleteUnused(tx, organizationId, before);
      const [{ used }] = await tx
        .select({ used: sum(exerciseMedia.size).mapWith(Number) })
        .from(exerciseMedia)
        .where(eq(exerciseMedia.organizationId, organizationId));
      if ((used ?? 0) + media.size > limit) {
        return { outcome: 'storage_full', unused };
      }
      await tx.insert(exerciseMedia).values({ ...media, organizationId });
      return { outcome: 'saved', unused };
    });
  }

  /** Adds a file of the catalog, removing the unused ones of the catalog. */
  addPlatform(media: NewMedia, before: Date): Promise<ExerciseMedia[]> {
    return this.db.transaction(async (tx) => {
      const unused = await this.deleteUnused(tx, null, before);
      await tx.insert(exerciseMedia).values({ ...media, organizationId: null });
      return unused;
    });
  }

  /**
   * The only place media records are removed for being unused. Anything that
   * starts referencing media MUST be added here.
   */
  private async deleteUnused(
    tx: Transaction,
    organizationId: string | null,
    before: Date,
  ): Promise<ExerciseMedia[]> {
    await this.closeExpiredSessions(tx, organizationId);
    const unreferenced = and(
      notExists(
        tx
          .select({ id: exercises.id })
          .from(exercises)
          .where(eq(exercises.mediaId, exerciseMedia.id)),
      ),
      notExists(
        tx
          .select({ id: trainingExercises.id })
          .from(trainingExercises)
          .where(eq(trainingExercises.mediaId, exerciseMedia.id)),
      ),
      notExists(
        tx
          .select({ id: trainingSessionExercises.id })
          .from(trainingSessionExercises)
          .where(eq(trainingSessionExercises.mediaId, exerciseMedia.id)),
      ),
    );
    // Locks first: an exercise being saved with one of them finishes before
    // the references are read again, by the delete.
    const candidates = await tx
      .select({ id: exerciseMedia.id })
      .from(exerciseMedia)
      .where(
        and(
          ownedBy(organizationId),
          lt(exerciseMedia.createdAt, before),
          unreferenced,
        ),
      )
      .for('update');
    if (!candidates.length) return [];
    return tx
      .delete(exerciseMedia)
      .where(
        and(
          inArray(
            exerciseMedia.id,
            candidates.map((row) => row.id),
          ),
          unreferenced,
        ),
      )
      .returning();
  }

  /**
   * A student who stopped training must not hold files: sessions of past days
   * are stored as incomplete, which releases them. A file of the catalog may be
   * held by any organization, so all of them are closed.
   */
  private async closeExpiredSessions(
    tx: Transaction,
    organizationId: string | null,
  ): Promise<void> {
    const closed = await tx
      .update(trainingSessions)
      .set({ status: TrainingSessionStatus.INCOMPLETE })
      .where(
        and(
          organizationId
            ? eq(trainingSessions.organizationId, organizationId)
            : undefined,
          eq(trainingSessions.status, TrainingSessionStatus.IN_PROGRESS),
          lt(trainingSessions.day, sessionDay(new Date())),
        ),
      )
      .returning({ id: trainingSessions.id });
    if (!closed.length) return;
    await tx
      .update(trainingSessionExercises)
      .set({ mediaId: null })
      .where(
        inArray(
          trainingSessionExercises.sessionId,
          closed.map((session) => session.id),
        ),
      );
  }

  /** Serializes the verification of one upload. `null` when there is no such media. */
  withMedia<T>(
    organizationId: string | null,
    mediaId: string,
    work: (locked: LockedMedia) => Promise<T>,
  ): Promise<T | null> {
    return this.db.transaction(async (tx) => {
      const [media] = await tx
        .select()
        .from(exerciseMedia)
        .where(own(organizationId, mediaId))
        .for('update');
      if (!media) return null;
      return work({
        media,
        markReady: async () => {
          await tx
            .update(exerciseMedia)
            .set({ status: MediaStatus.READY })
            .where(own(organizationId, mediaId));
        },
        remove: async () => {
          await tx.delete(exerciseMedia).where(own(organizationId, mediaId));
        },
      });
    });
  }
}
