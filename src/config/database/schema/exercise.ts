import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { organizations } from './organization';

export enum MuscleGroup {
  CHEST = 'CHEST',
  BACK = 'BACK',
  SHOULDERS = 'SHOULDERS',
  BICEPS = 'BICEPS',
  TRICEPS = 'TRICEPS',
  FOREARMS = 'FOREARMS',
  QUADRICEPS = 'QUADRICEPS',
  HAMSTRINGS = 'HAMSTRINGS',
  GLUTES = 'GLUTES',
  CALVES = 'CALVES',
  CORE = 'CORE',
  FULL_BODY = 'FULL_BODY',
}

export enum ExerciseCategory {
  FREE_WEIGHT = 'FREE_WEIGHT',
  MACHINE = 'MACHINE',
  CABLE = 'CABLE',
  BODYWEIGHT = 'BODYWEIGHT',
  ACCESSORY = 'ACCESSORY',
  CARDIO = 'CARDIO',
  MOBILITY = 'MOBILITY',
}

export enum MediaKind {
  IMAGE = 'IMAGE',
  GIF = 'GIF',
  VIDEO = 'VIDEO',
}

export enum MediaStatus {
  /** Authorized to be uploaded and not verified yet. */
  PENDING = 'PENDING',
  READY = 'READY',
}

const values = <T extends string>(input: Record<string, T>) =>
  Object.values(input) as [T, ...T[]];

export const muscleGroupEnum = pgEnum('muscle_group', values(MuscleGroup));
export const exerciseCategoryEnum = pgEnum(
  'exercise_category',
  values(ExerciseCategory),
);
export const mediaKindEnum = pgEnum('media_kind', values(MediaKind));
export const mediaStatusEnum = pgEnum('media_status', values(MediaStatus));

/** `null` belongs to the platform catalog. */
const owner = () =>
  uuid('organization_id').references(() => organizations.id, {
    onDelete: 'cascade',
  });

const id = () =>
  uuid('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`);

/** A stored file. Its content never changes: replacing creates another one. */
export const exerciseMedia = pgTable(
  'exercise_media',
  {
    id: id(),
    organizationId: owner(),
    kind: mediaKindEnum('kind').notNull(),
    contentType: varchar('content_type', { length: 50 }).notNull(),
    size: integer('size').notNull(),
    status: mediaStatusEnum('status').notNull().default(MediaStatus.PENDING),
    /** A small version of a still image. Not counted in the space used. */
    hasThumbnail: boolean('has_thumbnail').notNull().default(false),
    /** A demonstration without sound, played on its own and in a loop. */
    isAnimation: boolean('is_animation').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('exercise_media_organization_idx').on(t.organizationId)],
);

export const exercises = pgTable(
  'exercises',
  {
    id: id(),
    organizationId: owner(),
    /** Stable key of the versioned catalog file. Global exercises only. */
    catalogKey: varchar('catalog_key', { length: 80 }).unique(),
    name: varchar('name', { length: 120 }).notNull(),
    muscleGroup: muscleGroupEnum('muscle_group').notNull(),
    category: exerciseCategoryEnum('category').notNull(),
    instructions: varchar('instructions', { length: 2000 }),
    videoUrl: varchar('video_url', { length: 500 }),
    mediaId: uuid('media_id').references(() => exerciseMedia.id),
    /**
     * When an administrator created or edited it here. Global exercises only:
     * from then on no import overwrites it.
     */
    curatedAt: timestamp('curated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index('exercises_organization_idx').on(t.organizationId),
    index('exercises_media_idx').on(t.mediaId),
    check(
      'exercises_catalog_key_is_global',
      sql`${t.catalogKey} IS NULL OR ${t.organizationId} IS NULL`,
    ),
  ],
);

/** Global exercises an administrator removed: no import brings them back. */
export const catalogRemovedKeys = pgTable('catalog_removed_keys', {
  key: varchar('key', { length: 80 }).primaryKey(),
  removedAt: timestamp('removed_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type Exercise = typeof exercises.$inferSelect;
export type ExerciseMedia = typeof exerciseMedia.$inferSelect;
