import { z } from 'zod';
import { ExerciseTarget } from '@config/database/schema';
import { hasNoNul, isPlainLine, isVisible } from '@shared/validation/text';

export const MAX_WORKOUTS = 12;
export const MAX_EXERCISES_PER_WORKOUT = 30;
export const MAX_EXERCISES_PER_GROUP = 4;

const int = (min: number, max: number) => z.number().int().min(min).max(max);

const planNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((value) => isPlainLine(value) && isVisible(value), 'Invalid text');

const workoutNameSchema = z
  .string()
  .trim()
  .max(80)
  .refine(isPlainLine, 'Invalid text')
  .nullish()
  .transform((value) => value || null);

const notesSchema = z
  .string()
  .trim()
  .max(500)
  .refine(hasNoNul, 'Invalid text')
  .nullish()
  .transform((value) => value || null);

/** Which fields each target requires; the other ones must be absent. */
const TARGET_FIELDS = {
  [ExerciseTarget.REPS]: {
    required: 'repsMin',
    allowed: ['repsMin', 'repsMax'],
  },
  [ExerciseTarget.DURATION]: {
    required: 'durationSeconds',
    allowed: ['durationSeconds'],
  },
  [ExerciseTarget.FAILURE]: { required: null, allowed: [] as string[] },
} as const;

const exerciseInput = z
  .object({
    /** An item already in the plan keeps its copy of the exercise. */
    id: z.uuid().optional(),
    /** A library exercise to copy into a new item. */
    exerciseId: z.uuid().optional(),
    sets: int(1, 20),
    target: z.enum(ExerciseTarget),
    repsMin: int(1, 999).nullish(),
    repsMax: int(1, 999).nullish(),
    durationSeconds: int(1, 3 * 60 * 60).nullish(),
    loadKg: z.number().min(0).max(999.99).multipleOf(0.01).nullish(),
    restSeconds: int(0, 60 * 60).nullish(),
    notes: notesSchema,
    joinedToPrevious: z.boolean().default(false),
  })
  .superRefine((item, context) => {
    const refuse = (path: string, message: string) =>
      context.addIssue({ code: 'custom', path: [path], message });

    if (Boolean(item.id) === Boolean(item.exerciseId)) {
      refuse('exerciseId', 'Send either `id` or `exerciseId`');
    }
    const { required, allowed } = TARGET_FIELDS[item.target];
    if (required && item[required] == null) refuse(required, 'Required');
    for (const field of ['repsMin', 'repsMax', 'durationSeconds'] as const) {
      if (
        item[field] != null &&
        !(allowed as readonly string[]).includes(field)
      ) {
        refuse(field, 'Not used by this target');
      }
    }
    if (
      item.repsMax != null &&
      item.repsMin != null &&
      item.repsMax < item.repsMin
    ) {
      refuse('repsMax', 'Lower than the minimum');
    }
  })
  .transform((item) => ({
    ...item,
    repsMin: item.repsMin ?? null,
    repsMax: item.repsMax ?? null,
    durationSeconds: item.durationSeconds ?? null,
    loadKg: item.loadKg ?? null,
    restSeconds: item.restSeconds ?? null,
  }));

/**
 * A group is a run of neighbours joined to the one before. It is done in
 * rounds, so its sets are the same, and it rests only after the last one.
 */
function validGroups(
  items: z.output<typeof exerciseInput>[],
  context: z.RefinementCtx,
) {
  const refuse = (at: number, path: string, message: string) =>
    context.addIssue({ code: 'custom', path: [at, path], message });
  let size = 0;
  items.forEach((item, at) => {
    size = item.joinedToPrevious ? size + 1 : 1;
    if (!item.joinedToPrevious) return;
    if (at === 0) return refuse(at, 'joinedToPrevious', 'Nothing before it');
    if (size > MAX_EXERCISES_PER_GROUP) {
      refuse(at, 'joinedToPrevious', 'Group too large');
    }
    if (item.sets !== items[at - 1].sets) {
      refuse(at, 'sets', 'Differs from its group');
    }
    if (items[at - 1].restSeconds) {
      refuse(at - 1, 'restSeconds', 'Only the last of a group rests');
    }
  });
}

const workoutInput = z.object({
  id: z.uuid().optional(),
  name: workoutNameSchema,
  exercises: z
    .array(exerciseInput)
    .min(1)
    .max(MAX_EXERCISES_PER_WORKOUT)
    .superRefine(validGroups),
});

const contentShape = {
  name: planNameSchema,
  workouts: z.array(workoutInput).min(1).max(MAX_WORKOUTS),
};

/** The same id twice would write one row from two places of the plan. */
function uniqueIds(
  content: { workouts?: z.output<typeof workoutInput>[] },
  context: z.RefinementCtx,
) {
  const seen = new Set<string>();
  const check = (id: string | undefined, path: (string | number)[]) => {
    if (!id) return;
    if (seen.has(id)) {
      context.addIssue({ code: 'custom', path, message: 'Repeated id' });
    }
    seen.add(id);
  };
  content.workouts?.forEach((workout, w) => {
    check(workout.id, ['workouts', w, 'id']);
    workout.exercises.forEach((item, e) =>
      check(item.id, ['workouts', w, 'exercises', e, 'id']),
    );
  });
}

const weeklyFrequency = int(1, 7);

export const templateSchema = z.object(contentShape).superRefine(uniqueIds);
export type PlanContentDto = z.output<typeof templateSchema>;
export type ExerciseInputDto =
  PlanContentDto['workouts'][number]['exercises'][number];

export const updateTemplateSchema = z
  .object({ ...contentShape, revision: z.uuid() })
  .superRefine(uniqueIds);
export type UpdateTemplateDto = z.output<typeof updateTemplateSchema>;

export const updatePlanSchema = z
  .object({ ...contentShape, revision: z.uuid(), weeklyFrequency })
  .superRefine(uniqueIds);
export type UpdatePlanDto = z.output<typeof updatePlanSchema>;

/** A copy of a template, own or ready, or the whole content of a plan built from scratch. */
export const assignPlanSchema = z
  .object({
    weeklyFrequency,
    /** Confirms that the current plan of the student will be erased. */
    replace: z.boolean().default(false),
    templateId: z.uuid().optional(),
    /** One offered by the product, given without becoming a template. */
    readyTemplateKey: z.string().min(1).max(60).optional(),
    name: contentShape.name.optional(),
    workouts: contentShape.workouts.optional(),
  })
  .superRefine((body, context) => {
    if (body.templateId && body.readyTemplateKey) {
      context.addIssue({
        code: 'custom',
        path: ['readyTemplateKey'],
        message: 'Send only one template',
      });
    }
    const copied = Boolean(body.templateId || body.readyTemplateKey);
    for (const field of ['name', 'workouts'] as const) {
      if (copied === (body[field] !== undefined)) {
        context.addIssue({
          code: 'custom',
          path: [field],
          message: copied ? 'Comes from the template' : 'Required',
        });
      }
    }
    uniqueIds(body, context);
  });
export type AssignPlanDto = z.output<typeof assignPlanSchema>;
