import { z } from 'zod';
import { TrainingSessionStatus } from '@config/database/schema';
import { PaginatedResponseSchema } from '@shared/dtos/pagination.dto';
import type {
  SessionSummary,
  SessionTree,
} from '@shared/repository/trainingSessions.repository';
import { exerciseView, toExerciseView } from '@shared/training/exerciseView';

const count = z.number().int().nonnegative();

const sessionHead = z.object({
  id: z.uuid(),
  status: z.enum(TrainingSessionStatus),
  day: z.iso.date().describe('Day it started, in the time zone of Brasília.'),
  planName: z.string(),
  workoutName: z.string().nullable(),
  workoutPosition: count.describe('0 for workout A.'),
});

export const sessionDetail = sessionHead.extend({
  exercises: z.array(
    exerciseView.extend({
      doneSets: z.array(
        z.object({
          number: z.number().int().positive(),
          loadKg: z.number().nullable(),
          reps: z.number().int().nullable(),
        }),
      ),
    }),
  ),
});
export type SessionDetail = z.infer<typeof sessionDetail>;

export const sessionPage = PaginatedResponseSchema(
  sessionHead.extend({ doneSets: count, totalSets: count }),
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
});

export const toSessionDetail = (session: SessionTree): SessionDetail => ({
  ...head(session),
  exercises: session.exercises.map((item) => ({
    ...toExerciseView(item),
    doneSets: item.doneSets.map((set) => ({
      number: set.setNumber,
      loadKg: set.loadKg,
      reps: set.reps,
    })),
  })),
});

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
    doneSets: session.doneSets,
    totalSets: session.totalSets,
  })),
});
