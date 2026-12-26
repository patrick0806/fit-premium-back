import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, isNull, or } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  exerciseMedia,
  exercises,
  MediaStatus,
  type Exercise,
  type ExerciseCategory,
  type MuscleGroup,
} from '@config/database/schema';
import { containsText, foldedColumn } from './textSearch';
import { loadMedia } from './mediaRecords';

export type ExerciseValues = Pick<
  Exercise,
  | 'name'
  | 'muscleGroup'
  | 'category'
  | 'instructions'
  | 'videoUrl'
  | 'mediaId'
>;

export type ExerciseScope = 'GLOBAL' | 'OWN';

export interface ExerciseListQuery {
  search?: string;
  scope?: ExerciseScope;
  muscleGroup?: MuscleGroup;
  category?: ExerciseCategory;
  page: number;
  pageSize: number;
}

/** The media chosen does not exist, is of another organization or unverified. */
export type MediaMissing = 'media_missing';

type Transaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

const own = (organizationId: string, exerciseId: string) =>
  and(
    eq(exercises.organizationId, organizationId),
    eq(exercises.id, exerciseId),
  );

const inScope = (organizationId: string, scope?: ExerciseScope) => {
  const global = isNull(exercises.organizationId);
  const mine = eq(exercises.organizationId, organizationId);
  if (scope === 'GLOBAL') return global;
  if (scope === 'OWN') return mine;
  return or(global, mine);
};

/**
 * Reads reach the platform catalog and the organization received. Writes only
 * reach the organization: no method accepts a `null` owner.
 */
@Injectable()
export class ExercisesRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async list(organizationId: string, query: ExerciseListQuery) {
    const where = and(
      inScope(organizationId, query.scope),
      query.muscleGroup && eq(exercises.muscleGroup, query.muscleGroup),
      query.category && eq(exercises.category, query.category),
      query.search ? containsText(exercises.name, query.search) : undefined,
    );
    const [rows, total] = await Promise.all([
      this.db
        .select()
        .from(exercises)
        .where(where)
        .orderBy(asc(foldedColumn(exercises.name)), asc(exercises.id))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.db.$count(exercises, where),
    ]);
    const media = await loadMedia(
      this.db,
      rows.map((row) => row.mediaId),
    );
    return { rows, total, media };
  }

  async findVisible(
    organizationId: string,
    exerciseId: string,
  ): Promise<Exercise | null> {
    const [row] = await this.db
      .select()
      .from(exercises)
      .where(and(inScope(organizationId), eq(exercises.id, exerciseId)));
    return row ?? null;
  }

  create(
    organizationId: string,
    values: ExerciseValues,
  ): Promise<Exercise | MediaMissing> {
    return this.db.transaction(async (tx) => {
      if (!(await holdMedia(tx, organizationId, values.mediaId))) {
        return 'media_missing';
      }
      const [saved] = await tx
        .insert(exercises)
        .values({ ...values, organizationId })
        .returning();
      return saved;
    });
  }

  /** `null` when the organization has no such exercise of its own. */
  updateOwn(
    organizationId: string,
    exerciseId: string,
    values: ExerciseValues,
  ): Promise<Exercise | MediaMissing | null> {
    return this.db.transaction(async (tx) => {
      const [current] = await tx
        .select({ id: exercises.id })
        .from(exercises)
        .where(own(organizationId, exerciseId));
      if (!current) return null;
      if (!(await holdMedia(tx, organizationId, values.mediaId))) {
        return 'media_missing';
      }
      const [saved] = await tx
        .update(exercises)
        .set({ ...values, updatedAt: new Date() })
        .where(own(organizationId, exerciseId))
        .returning();
      return saved ?? null;
    });
  }

  async deleteOwn(
    organizationId: string,
    exerciseId: string,
  ): Promise<boolean> {
    const removed = await this.db
      .delete(exercises)
      .where(own(organizationId, exerciseId))
      .returning({ id: exercises.id });
    return removed.length > 0;
  }
}

/**
 * Keeps the media from being removed until the exercise that uses it is saved.
 * `false` when the organization cannot use it.
 */
async function holdMedia(
  tx: Transaction,
  organizationId: string,
  mediaId: string | null,
): Promise<boolean> {
  if (!mediaId) return true;
  const [media] = await tx
    .select({ id: exerciseMedia.id })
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
    )
    .for('share');
  return Boolean(media);
}
