import { expect } from 'vitest';
import type { TestApp } from './app';
import { create } from './exercises';
import type { Coach } from './studentFlow';
import { activeStudent, assign, content, item, planPath } from './training';

export const SESSIONS = '/student/training-sessions';
export const historyPath = (studentId: string) =>
  `/organization/students/${studentId}/training-sessions`;
export const FREQUENCY = '/student/training-frequency';
export const frequencyPath = (studentId: string) =>
  `/organization/students/${studentId}/training-frequency`;
export const setPath = (
  sessionId: string,
  exerciseId: string,
  number: number,
) => `${SESSIONS}/${sessionId}/exercises/${exerciseId}/sets/${number}`;

/** Two workouts, the first with two exercises of 4 and 2 sets. */
export const twoWorkouts = (exerciseId: string, secondId: string) => {
  const body = content(exerciseId);
  body.workouts[0].exercises.push(item(secondId, { sets: 2 }));
  return body;
};

export async function studentWithPlan(
  api: TestApp,
  coach: Coach,
  { email = 'lia@example.com', exercise = {} } = {},
) {
  const source = await create(api, coach.token, exercise);
  const second = await create(api, coach.token, { name: 'Segundo' });
  const student = await activeStudent(api, coach, email);
  const { plan } = await assign(
    api,
    coach.token,
    student.id,
    twoWorkouts(source.id, second.id),
  );
  return { ...student, plan, exercise: source };
}

export async function start(
  api: TestApp,
  token: string,
  workoutId: string,
  abandonSessionId?: string,
) {
  const response = await api.request('POST', SESSIONS, {
    token,
    body: { workoutId, abandonSessionId },
  });
  expect(response.status).toBe(201);
  return response.body;
}

export const mark = (
  api: TestApp,
  token: string,
  session: any,
  exercise: number,
  number: number,
  body: object = {},
) =>
  api.request(
    'PUT',
    setPath(session.id, session.exercises[exercise].id, number),
    { token, body },
  );

export const finish = (api: TestApp, token: string, sessionId: string) =>
  api.request('POST', `${SESSIONS}/${sessionId}/complete`, { token });

/** Marks the last set of the last exercise and completes. */
export async function complete(api: TestApp, token: string, session: any) {
  const last = session.exercises.length - 1;
  await mark(api, token, session, last, session.exercises[last].sets);
  const response = await finish(api, token, session.id);
  expect(response.status).toBe(200);
  return response.body;
}

/** As if the session had started the day before. */
export const makeYesterday = (api: TestApp, sessionId: string) =>
  api.query(
    "UPDATE training_sessions SET day = day - 1, started_at = started_at - interval '1 day' WHERE id = $1",
    [sessionId],
  );

export { planPath };
