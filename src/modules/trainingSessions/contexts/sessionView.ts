import { z } from 'zod';
import type { MediaPreviews } from '@shared/exercises/preview';
import { TrainingSessionStatus } from '@config/database/schema';
import { PaginatedResponseSchema } from '@shared/dtos/pagination.dto';
import type {
  SessionSummary,
  SessionTree,
} from '@shared/repository/trainingSessions.repository';
import { exerciseView, toExerciseView } from '@shared/training/exerciseView';
import { feedbackOpen } from '@shared/training/feedback';

const count = z.number().int().nonnegative();

const doneSet = z.object({
  number: z.number().int().positive(),
  loadKg: z.number().nullable(),
  reps: z.number().int().nullable(),
});

const toDoneSet = (set: {
  setNumber: number;
  loadKg: number | null;
  reps: number | null;
}) => ({ number: set.setNumber, loadKg: set.loadKg, reps: set.reps });

const sessionHead = z.object({
  id: z.uuid(),
  status: z.enum(TrainingSessionStatus),
  day: z.iso.date().describe('Day it started, in the time zone of Brasília.'),
  planName: z.string(),
  workoutName: z.string().nullable(),
  workoutPosition: count.describe('0 for workout A.'),
  feedback: z
    .object({
      effort: z.number().int().nullable(),
      comment: z.string().nullable(),
    })
    .nullable()
    .describe('What the student said after completing.'),
  feedbackOpen: z
    .boolean()
    .describe('The student can still write or change the feedback.'),
});

export const sessionDetail = sessionHead.extend({
  exercises: z.array(
    exerciseView.extend({
      doneSets: z.array(doneSet),
      previous: z
        .object({ day: z.iso.date(), sets: z.array(doneSet) })
        .nullable()
        .describe(
          'Latest completed session with an exercise of this name; only while open.',
        ),
    }),
  ),
});
export type SessionDetail = z.infer<typeof sessionDetail>;

export const sessionPage = PaginatedResponseSchema(
  sessionHead.extend({
    doneSets: count,
    totalSets: count,
    volumeKg: z.number().nonnegative(),
    durationMinutes: count
      .nullable()
      .describe('From start to completion; `null` when not completed or long.'),
    exercises: z.array(
      z.object({
        name: z.string(),
        doneSets: count,
        reps: z.number().int().nullable(),
        loadKg: z.number().nullable(),
      }),
    ),
  }),
);
export type SessionPage = z.infer<typeof sessionPage>;

export const historyQuery = z.object({
  page: z.coerce.number().int().positive().max(100_000).default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export type HistoryQuery = z.infer<typeof historyQuery>;

/** Field by field: nothing of the rows goes out by accident. */
const head = (session: SessionTree | SessionSummary) => ({
  id: session.id,
  status: session.status,
  day: session.day,
  planName: session.planName,
  workoutName: session.workoutName,
  workoutPosition: session.workoutPosition,
  feedback: session.feedbackAt
    ? { effort: session.effort, comment: session.feedback }
    : null,
  feedbackOpen: feedbackOpen(session, new Date()),
});

/** Only a session still open shows the pictures: the history does not. */
export const toSessionDetail = (
  session: SessionTree,
  previews?: MediaPreviews,
): SessionDetail => ({
  ...head(session),
  exercises: session.exercises.map((item) => ({
    ...toExerciseView(
      item,
      session.status === TrainingSessionStatus.IN_PROGRESS
        ? previews
        : undefined,
    ),
    doneSets: item.doneSets.map(toDoneSet),
    previous: item.previous
      ? { day: item.previous.day, sets: item.previous.sets.map(toDoneSet) }
      : null,
  })),
});

const sum = <T>(items: T[], of: (item: T) => number) =>
  Math.round(items.reduce((total, item) => total + of(item), 0) * 100) / 100;

/** A session left open for hours says nothing about how long it took. */
const LONGEST_MINUTES = 240;

function duration({ startedAt, completedAt }: SessionSummary) {
  if (!completedAt) return null;
  const minutes = Math.round(
    (completedAt.getTime() - startedAt.getTime()) / 60_000,
  );
  return minutes <= LONGEST_MINUTES ? minutes : null;
}

export const toSessionPage = (
  { page, pageSize }: HistoryQuery,
  { rows, total }: { rows: SessionSummary[]; total: number },
): SessionPage => ({
  page,
  pageSize,
  totalElements: total,
  totalPages: Math.ceil(total / pageSize),
  content: rows.map((session) => ({
    ...head(session),
    doneSets: sum(session.exercises, (item) => item.done),
    totalSets: sum(session.exercises, (item) => item.sets),
    volumeKg: sum(session.exercises, (item) => item.volumeKg),
    durationMinutes: duration(session),
    exercises: session.exercises.map((item) => ({
      name: item.name,
      doneSets: item.done,
      reps: item.reps,
      loadKg: item.loadKg,
    })),
  })),
});
