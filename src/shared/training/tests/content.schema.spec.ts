import { describe, expect, it } from 'vitest';
import {
  assignPlanSchema,
  templateSchema,
  updatePlanSchema,
} from '../content.schema';

const ID = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';

const item = (extra: object = {}) => ({
  exerciseId: ID,
  sets: 3,
  target: 'REPS',
  repsMin: 8,
  ...extra,
});
const content = (exercise: object = item(), extra: object = {}) => ({
  name: 'Hipertrofia',
  workouts: [{ exercises: [exercise] }],
  ...extra,
});

/** Paths refused, as the API reports them. */
const refused = (input: unknown, schema: typeof templateSchema = templateSchema) => {
  const result = schema.safeParse(input);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join('.'));
};
const at = 'workouts.0.exercises.0';

describe('plan content', () => {
  it('accepts the three targets and clears what is not sent', () => {
    const parsed = templateSchema.parse(
      content(item({ repsMax: 12, loadKg: 40.5, restSeconds: 90 })),
    );
    expect(parsed.workouts[0].exercises[0]).toMatchObject({
      repsMin: 8,
      repsMax: 12,
      loadKg: 40.5,
      durationSeconds: null,
      notes: null,
    });
    expect(parsed.workouts[0].name).toBeNull();
    expect(
      refused(content(item({ target: 'DURATION', repsMin: null, durationSeconds: 45 }))),
    ).toEqual([]);
    expect(refused(content(item({ target: 'FAILURE', repsMin: undefined })))).toEqual([]);
  });

  it.each([
    [{ sets: 0 }, 'sets'],
    [{ sets: 21 }, 'sets'],
    [{ sets: undefined }, 'sets'],
    [{ target: undefined }, 'target'],
    [{ repsMin: 0 }, 'repsMin'],
    [{ repsMax: 1000 }, 'repsMax'],
    [{ loadKg: -1 }, 'loadKg'],
    [{ loadKg: 1000 }, 'loadKg'],
    [{ loadKg: 1.005 }, 'loadKg'],
    [{ restSeconds: 3601 }, 'restSeconds'],
    [{ notes: 'a'.repeat(501) }, 'notes'],
    [{ exerciseId: 'x' }, 'exerciseId'],
  ])('refuses %o', (extra, field) => {
    expect(refused(content(item(extra)))).toContain(`${at}.${field}`);
  });

  it.each([
    [{ repsMin: undefined }, 'repsMin'],
    [{ repsMax: 7 }, 'repsMax'],
    [{ durationSeconds: 30 }, 'durationSeconds'],
    [{ target: 'DURATION' }, 'durationSeconds'],
    [{ target: 'DURATION', repsMin: null, durationSeconds: 10801 }, 'durationSeconds'],
    [{ target: 'FAILURE' }, 'repsMin'],
    [{ id: OTHER }, 'exerciseId'],
    [{ exerciseId: undefined }, 'exerciseId'],
  ])('refuses the combination %o', (extra, field) => {
    expect(refused(content(item(extra)))).toContain(`${at}.${field}`);
  });

  it('limits names, workouts and exercises', () => {
    const many = (length: number) => Array.from({ length }, () => item());

    expect(refused(content(item(), { name: ' ' }))).toContain('name');
    expect(refused(content(item(), { name: 'a'.repeat(81) }))).toEqual(['name']);
    expect(refused(content(item(), { workouts: [] }))).toEqual(['workouts']);
    expect(refused({ name: 'P', workouts: [{ exercises: [] }] })).toEqual([
      'workouts.0.exercises',
    ]);
    expect(refused({ name: 'P', workouts: [{ exercises: many(31) }] })).toEqual([
      'workouts.0.exercises',
    ]);
    expect(
      refused({
        name: 'P',
        workouts: Array.from({ length: 13 }, () => ({ exercises: many(1) })),
      }),
    ).toEqual(['workouts']);
  });

  it('refuses the same id twice', () => {
    const kept = item({ id: OTHER, exerciseId: undefined });

    expect(refused({ name: 'P', workouts: [{ exercises: [kept, kept] }] })).toEqual([
      'workouts.0.exercises.1.id',
    ]);
  });

  it('asks a weekly frequency from 1 to 7 of a student plan', () => {
    for (const weeklyFrequency of [undefined, 0, 8, 2.5]) {
      const body = { ...content(), revision: ID, weeklyFrequency };
      expect(updatePlanSchema.safeParse(body).success).toBe(false);
      expect(
        assignPlanSchema.safeParse({ templateId: ID, weeklyFrequency }).success,
      ).toBe(false);
    }
  });

  it('takes either a template or the content when assigning', () => {
    const parse = (body: object) =>
      assignPlanSchema.safeParse({ weeklyFrequency: 3, ...body }).success;

    expect(parse({ templateId: ID })).toBe(true);
    expect(parse(content())).toBe(true);
    expect(parse({ readyTemplateKey: 'upper-lower' })).toBe(true);
    expect(parse({ templateId: ID, ...content() })).toBe(false);
    expect(parse({ readyTemplateKey: 'x', ...content() })).toBe(false);
    expect(parse({ readyTemplateKey: 'x', templateId: ID })).toBe(false);
    expect(parse({})).toBe(false);
    expect(parse({ name: 'P' })).toBe(false);
  });

  describe('groups', () => {
    const second = (extra: object = {}) =>
      item({ joinedToPrevious: true, ...extra });
    const sheet = (...exercises: object[]) => ({
      name: 'P',
      workouts: [{ exercises }],
    });
    const path = 'workouts.0.exercises';

    it('takes up to four neighbours, resting after the last', () => {
      const parsed = templateSchema.parse(
        sheet(item(), second(), second(), second({ restSeconds: 90 })),
      );

      expect(
        parsed.workouts[0].exercises.map((e) => e.joinedToPrevious),
      ).toEqual([false, true, true, true]);
    });

    it.each([
      [[second()], '0.joinedToPrevious'],
      [[item(), second(), second(), second(), second()], '4.joinedToPrevious'],
      [[item(), second({ sets: 4 })], '1.sets'],
      [[item({ restSeconds: 60 }), second()], '0.restSeconds'],
    ])('refuses %o', (exercises, field) => {
      expect(refused(sheet(...exercises))).toContain(`${path}.${field}`);
    });
  });
});
