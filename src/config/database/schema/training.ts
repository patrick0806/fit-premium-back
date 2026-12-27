import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  exerciseCategoryEnum,
  exerciseMedia,
  exercises,
  muscleGroupEnum,
} from './exercise';
import { organizations } from './organization';
import { students } from './student';

export enum ExerciseTarget {
  REPS = 'REPS',
  DURATION = 'DURATION',
  FAILURE = 'FAILURE',
}

export const exerciseTargetEnum = pgEnum('exercise_target', [
  ExerciseTarget.REPS,
  ExerciseTarget.DURATION,
  ExerciseTarget.FAILURE,
]);

const id = () =>
  uuid('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`);

const organization = () =>
  uuid('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' });

const instant = (name: string) =>
  timestamp(name, { withTimezone: true }).defaultNow().notNull();

/** A reusable template when `studentId` is null, else the plan of the student. */
export const trainingPlans = pgTable(
  'training_plans',
  {
    id: id(),
    organizationId: organization(),
    studentId: uuid('student_id').references(() => students.id, {
      onDelete: 'cascade',
    }),
    name: varchar('name', { length: 80 }).notNull(),
    /** Changes on every save, so a stale editor cannot overwrite. */
    revision: uuid('revision')
      .notNull()
      .default(sql`gen_random_uuid()`),
    createdAt: instant('created_at'),
    updatedAt: instant('updated_at'),
  },
  (t) => [
    index('training_plans_organization_idx').on(t.organizationId),
    // Nulls do not collide: one plan per student, any number of templates.
    uniqueIndex('training_plans_student_idx').on(t.studentId),
  ],
);

export const trainingWorkouts = pgTable(
  'training_workouts',
  {
    id: id(),
    planId: uuid('plan_id')
      .notNull()
      .references(() => trainingPlans.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    name: varchar('name', { length: 80 }),
  },
  (t) => [index('training_workouts_plan_idx').on(t.planId)],
);

/** A copy of a library exercise with its own parameters. */
export const trainingExercises = pgTable(
  'training_exercises',
  {
    id: id(),
    workoutId: uuid('workout_id')
      .notNull()
      .references(() => trainingWorkouts.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    /** Only where the copy came from: nothing shown is read through it. */
    exerciseId: uuid('exercise_id').references(() => exercises.id, {
      onDelete: 'set null',
    }),
    name: varchar('name', { length: 120 }).notNull(),
    muscleGroup: muscleGroupEnum('muscle_group').notNull(),
    category: exerciseCategoryEnum('category').notNull(),
    instructions: varchar('instructions', { length: 2000 }),
    videoUrl: varchar('video_url', { length: 500 }),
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
    index('training_exercises_workout_idx').on(t.workoutId),
    index('training_exercises_media_idx').on(t.mediaId),
    index('training_exercises_exercise_idx').on(t.exerciseId),
    check(
      'training_exercises_target',
      sql`(${t.target} = 'REPS' AND ${t.repsMin} IS NOT NULL AND ${t.durationSeconds} IS NULL AND (${t.repsMax} IS NULL OR ${t.repsMax} >= ${t.repsMin}))
        OR (${t.target} = 'DURATION' AND ${t.durationSeconds} IS NOT NULL AND ${t.repsMin} IS NULL AND ${t.repsMax} IS NULL)
        OR (${t.target} = 'FAILURE' AND ${t.durationSeconds} IS NULL AND ${t.repsMin} IS NULL AND ${t.repsMax} IS NULL)`,
    ),
  ],
);

/**
 * History of the planned weekly frequency: rows are only added. `null` means
 * the student was left without a plan.
 */
export const studentTrainingFrequencies = pgTable(
  'student_training_frequencies',
  {
    id: id(),
    organizationId: organization(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    weeklyFrequency: integer('weekly_frequency'),
    effectiveFrom: instant('effective_from'),
  },
  (t) => [
    index('student_training_frequencies_student_idx').on(
      t.studentId,
      t.effectiveFrom,
    ),
    index('student_training_frequencies_organization_idx').on(t.organizationId),
    check(
      'student_training_frequencies_range',
      sql`${t.weeklyFrequency} BETWEEN 1 AND 7`,
    ),
  ],
);

export type TrainingPlan = typeof trainingPlans.$inferSelect;
export type TrainingWorkout = typeof trainingWorkouts.$inferSelect;
export type TrainingExercise = typeof trainingExercises.$inferSelect;
