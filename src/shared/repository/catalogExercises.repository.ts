import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  catalogRemovedKeys,
  exerciseMedia,
  exercises,
  MediaStatus,
  type Exercise,
} from '@config/database/schema';
import type { CatalogState } from '@shared/exercises/importPlan';
import type { ExerciseListQuery, ExerciseValues } from './exercises.repository';
import {
  PlatformAuditRepository,
  type AuditEvent,
} from './platformAudit.repository';
import type { Transaction } from './subscriptions.repository';
import { containsText, foldedColumn } from './textSearch';
import { loadMedia } from './mediaRecords';

export type NewGlobalExercise = Omit<ExerciseValues, 'mediaId'> & {
  catalogKey: string;
  mediaId?: string | null;
  curatedAt?: Date | null;
};

/** What can be done while the catalog is locked. */
export interface CatalogWriter {
  state(): Promise<CatalogState>;
  find(exerciseId: string): Promise<Exercise | null>;
  /** `false` when it is not a verified file of the platform. */
  holdMedia(mediaId: string | null): Promise<boolean>;
  insert(values: NewGlobalExercise): Promise<Exercise>;
  update(exerciseId: string, values: Partial<NewGlobalExercise>): Promise<void>;
  remove(exercise: Exercise): Promise<void>;
  /** The key is in use again. */
  forgetRemoval(key: string): Promise<void>;
  audit(event: AuditEvent): Promise<void>;
}

const global = isNull(exercises.organizationId);
const byId = (exerciseId: string) => and(global, eq(exercises.id, exerciseId));

const DRY_RUN = Symbol('dry run');

/** The platform catalog. Nothing here reaches an exercise of an organization. */
@Injectable()
export class CatalogExercisesRepository {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly auditRepository: PlatformAuditRepository,
  ) {}

  async list(query: Omit<ExerciseListQuery, 'scope'>) {
    const where = and(
      global,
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

  async find(exerciseId: string): Promise<Exercise | null> {
    const [row] = await this.db
      .select()
      .from(exercises)
      .where(byId(exerciseId));
    return row ?? null;
  }

  state(): Promise<CatalogState> {
    return stateOf(this.db);
  }

  /**
   * One change of the catalog at a time, all or nothing. With `dryRun` the work
   * is undone and only its result comes back.
   */
  async withLock<T>(
    work: (writer: CatalogWriter) => Promise<T>,
    { dryRun = false } = {},
  ): Promise<T> {
    let result!: T;
    try {
      await this.db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtext('premiumfit:catalog'))`,
        );
        result = await work(this.writer(tx));
        if (dryRun) throw DRY_RUN;
      });
    } catch (error) {
      if (error !== DRY_RUN) throw error;
    }
    return result;
  }

  private writer(tx: Transaction): CatalogWriter {
    return {
      state: () => stateOf(tx),
      find: async (exerciseId) => {
        const [row] = await tx
          .select()
          .from(exercises)
          .where(byId(exerciseId))
          .for('update');
        return row ?? null;
      },
      holdMedia: async (mediaId) => {
        if (!mediaId) return true;
        const [media] = await tx
          .select({ id: exerciseMedia.id })
          .from(exerciseMedia)
          .where(
            and(
              eq(exerciseMedia.id, mediaId),
              isNull(exerciseMedia.organizationId),
              eq(exerciseMedia.status, MediaStatus.READY),
            ),
          )
          .for('share');
        return Boolean(media);
      },
      insert: async (values) => {
        const [row] = await tx
          .insert(exercises)
          .values({ ...values, organizationId: null })
          .returning();
        return row;
      },
      update: async (exerciseId, values) => {
        await tx
          .update(exercises)
          .set({ ...values, updatedAt: new Date() })
          .where(byId(exerciseId));
      },
      remove: async ({ id, catalogKey }) => {
        await tx.delete(exercises).where(byId(id));
        if (!catalogKey) return;
        await tx
          .insert(catalogRemovedKeys)
          .values({ key: catalogKey })
          .onConflictDoNothing();
      },
      forgetRemoval: async (key) => {
        await tx
          .delete(catalogRemovedKeys)
          .where(eq(catalogRemovedKeys.key, key));
      },
      audit: (event) => this.auditRepository.record(event, tx),
    };
  }
}

async function stateOf(
  db: NodePgDatabase | Transaction,
): Promise<CatalogState> {
  const rows = await db
    .select()
    .from(exercises)
    .where(global)
    .orderBy(asc(exercises.id));
  const removed = await db.select().from(catalogRemovedKeys);
  return { exercises: rows, removedKeys: removed.map((row) => row.key) };
}
