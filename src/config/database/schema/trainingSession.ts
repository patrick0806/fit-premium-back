import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  exerciseCategoryEnum,
  exerciseMedia,
  muscleGroupEnum,
} from './exercise';
import { organizations } from './organization';
import { students } from './student';
import { exerciseTargetEnum } from './training';

export enum TrainingSessionStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  INCOMPLETE = 'INCOMPLETE',
}

export const trainingSessionStatusEnum = pgEnum('training_session_status', [
  TrainingSessionStatus.IN_PROGRESS,
  TrainingSessionStatus.COMPLETED,
  TrainingSessionStatus.INCOMPLETE,
]);

const id = () =>
  uuid('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`);

/**
 * One execution of a workout, with a copy of what was prescribed. A row of
 * another day may still say `IN_PROGRESS`: the status is derived from `day`.
 */
export const trainingSessions = pgTable(
  'training_sessions',
  {
    id: id(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    status: trainingSessionStatusEnum('status')
      .notNull()
      .default(TrainingSessionStatus.IN_PROGRESS),
    /** Day it started, in the time zone of Brasília. */
    day: date('day', { mode: 'string' }).notNull(),
    // Where it came from, without a foreign key: the plan can be erased.
    planId: uuid('plan_id').notNull(),
    workoutId: uuid('workout_id').notNull(),
    workoutPosition: integer('workout_position').notNull(),
    planName: varchar('plan_name', { length: 80 }).notNull(),
    workoutName: varchar('workout_name', { length: 80 }),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    // What the student says after it. May hold health data: never logged.
    effort: integer('effort'),
    feedback: varchar('feedback', { length: 500 }),
    feedbackAt: timestamp('feedback_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('training_sessions_open_idx')
      .on(t.studentId)
      .where(sql`${t.status} = 'IN_PROGRESS'`),
    index('training_sessions_student_idx').on(t.studentId, t.startedAt),
    index('training_sessions_organization_idx').on(t.organizationId),
    check(
      'training_sessions_completed',
      sql`(${t.status} = 'COMPLETED') = (${t.completedAt} IS NOT NULL)`,
    ),
    check('training_sessions_effort', sql`${t.effort} BETWEEN 1 AND 5`),
  ],
);

export const trainingSessionExercises = pgTable(
  'training_session_exercises',
  {
    id: id(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => trainingSessions.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    muscleGroup: muscleGroupEnum('muscle_group').notNull(),
    category: exerciseCategoryEnum('category').notNull(),
    instructions: varchar('instructions', { length: 2000 }),
    videoUrl: varchar('video_url', { length: 500 }),
    /** Held only while the session is open. */
    mediaId: uuid('media_id').references(() => exerciseMedia.id),
    sets: integer('sets').notNull(),
    target: exerciseTargetEnum('target').notNull(),
    repsMin: integer('reps_min'),
    repsMax: integer('reps_max'),
    durationSeconds: integer('duration_seconds'),
    loadKg: numeric('load_kg', { precision: 5, scale: 2, mode: 'number' }),
    restSeconds: integer('rest_seconds'),
    /** Done together with the one before it: bi-set, tri-set and so on. */
    joinedToPrevious: boolean('joined_to_previous').notNull().default(false),
    notes: varchar('notes', { length: 500 }),
  },
  (t) => [
    index('training_session_exercises_session_idx').on(t.sessionId),
    index('training_session_exercises_media_idx').on(t.mediaId),
  ],
);

/** A row means the set was done; unmarking removes it. */
export const trainingSessionSets = pgTable(
  'training_session_sets',
  {
    sessionExerciseId: uuid('session_exercise_id')
      .notNull()
      .references(() => trainingSessionExercises.id, { onDelete: 'cascade' }),
    setNumber: integer('set_number').notNull(),
    loadKg: numeric('load_kg', { precision: 5, scale: 2, mode: 'number' }),
    reps: integer('reps'),
    doneAt: timestamp('done_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.sessionExerciseId, t.setNumber] }),
    check(
      'training_session_sets_values',
      sql`${t.setNumber} BETWEEN 1 AND 20
        AND (${t.loadKg} IS NULL OR ${t.loadKg} BETWEEN 0 AND 999.99)
        AND (${t.reps} IS NULL OR ${t.reps} BETWEEN 0 AND 999)`,
    ),
  ],
);

export type TrainingSession = typeof trainingSessions.$inferSelect;
export type TrainingSessionExercise =
  typeof trainingSessionExercises.$inferSelect;
export type TrainingSessionSet = typeof trainingSessionSets.$inferSelect;
