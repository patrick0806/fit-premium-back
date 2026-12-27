import { expect } from 'vitest';
import type { TestApp } from './app';
import { accept, createCoach, invite, type Coach } from './studentFlow';

export const TEMPLATES = '/organization/training-templates';
export const planPath = (studentId: string) =>
  `/organization/students/${studentId}/training-plan`;
export const OWN_PLAN = '/student/training-plan';

export const item = (exerciseId: string, extra: object = {}) => ({
  exerciseId,
  sets: 4,
  target: 'REPS',
  repsMin: 8,
  repsMax: 12,
  loadKg: 40.5,
  restSeconds: 90,
  ...extra,
});

export const content = (
  exerciseId: string,
  workouts = ['Pernas', 'Peito'],
  name = 'Hipertrofia',
) => ({
  name,
  workouts: workouts.map((workout) => ({
    name: workout,
    exercises: [item(exerciseId)],
  })),
});

export async function createTemplate(
  api: TestApp,
  token: string,
  body: object,
) {
  const response = await api.request('POST', TEMPLATES, { token, body });
  expect(response.status).toBe(201);
  return response.body;
}

/** The plan read by the editor, turned into what it sends back. */
export const editable = (plan: any) => ({
  name: plan.name,
  revision: plan.revision,
  workouts: plan.workouts.map((workout: any) => ({
    id: workout.id,
    name: workout.name,
    exercises: workout.exercises.map((e: any) => ({
      id: e.id,
      sets: e.sets,
      target: e.target,
      repsMin: e.repsMin,
      repsMax: e.repsMax,
      durationSeconds: e.durationSeconds,
      loadKg: e.loadKg,
      restSeconds: e.restSeconds,
      notes: e.notes,
      joinedToPrevious: e.joinedToPrevious,
    })),
  })),
});

export async function assign(
  api: TestApp,
  token: string,
  studentId: string,
  body: object,
) {
  const response = await api.request('POST', planPath(studentId), {
    token,
    body: { weeklyFrequency: 3, ...body },
  });
  expect(response.status).toBe(201);
  return response.body;
}

/** An active student of the coach, signed in. */
export async function activeStudent(
  api: TestApp,
  coach: Coach,
  email = 'lia@example.com',
) {
  const { id, token } = await invite(api, coach, email);
  const accepted = await accept(api, coach, token);
  expect(accepted.status).toBe(200);
  return { id, token: accepted.body.accessToken as string };
}

export { createCoach };
