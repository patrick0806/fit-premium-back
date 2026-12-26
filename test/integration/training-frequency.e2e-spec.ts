import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sessionDay } from '../../src/shared/training/sessionDay';
import { createTestApp, type TestApp } from './support/app';
import {
  complete,
  FREQUENCY,
  frequencyPath,
  makeYesterday,
  start,
  studentWithPlan,
  twoWorkouts,
} from './support/sessions';
import { invite, type Coach } from './support/studentFlow';
import { activeStudent, assign, createCoach } from './support/training';
import { create } from './support/exercises';

let api: TestApp;
let ana: Coach;
let bruno: Coach;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(async () => {
  await api.reset();
  ana = await createCoach(api);
  bruno = await createCoach(api, 'bruno@example.com');
});

const get = (path: string, token: string) =>
  api.request('GET', path, { token });
const currentMonth = () => sessionDay(new Date()).slice(0, 7);
/** `YYYY-MM` that many months from the current one. */
const monthFromNow = (offset: number) => {
  const [year, month] = currentMonth().split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 15))
    .toISOString()
    .slice(0, 7);
};
/** Moves the activation and the plan of the student three months back. */
async function backdate(studentId: string) {
  const since = `${monthFromNow(-3)}-01T12:00:00Z`;
  await api.query('UPDATE students SET activated_at = $2 WHERE id = $1', [
    studentId,
    since,
  ]);
  await api.query(
    'UPDATE student_training_frequencies SET effective_from = $2 WHERE student_id = $1',
    [studentId, since],
  );
}

describe('training frequency', () => {
  it('gives both sides the same numbers, of completed sessions only', async () => {
    const lia = await studentWithPlan(api, ana);
    const [first, second] = lia.plan.workouts;
    for (let index = 0; index < 2; index++) {
      await complete(api, lia.token, await start(api, lia.token, first.id));
    }
    const left = await start(api, lia.token, second.id);
    await makeYesterday(api, left.id);
    await start(api, lia.token, first.id); // stays in progress

    // Sessions of others, of the same organization and of another.
    for (const [coach, email] of [
      [ana, 'bia@example.com'],
      [bruno, 'caio@example.com'],
    ] as const) {
      const exercise = await create(api, coach.token);
      const second = await create(api, coach.token);
      const other = await activeStudent(api, coach, email);
      const { plan } = await assign(
        api,
        coach.token,
        other.id,
        twoWorkouts(exercise.id, second.id),
      );
      const workout = plan.workouts[0].id;
      await complete(api, other.token, await start(api, other.token, workout));
    }

    const own = await get(FREQUENCY, lia.token);
    expect(own.status).toBe(200);
    expect(own.body.frequency).toEqual({
      month: currentMonth(),
      firstMonth: currentMonth(),
      currentMonth: currentMonth(),
      until: sessionDay(new Date()),
      completed: 2,
      // Activated today, frequency 3: one day of it.
      expected: 0.4,
      percent: 467,
    });
    const seen = await get(frequencyPath(lia.id), ana.token);
    expect(seen.body).toEqual(own.body);
  });

  it('answers previous months and refuses the ones out of range', async () => {
    const lia = await studentWithPlan(api, ana);
    await backdate(lia.id);
    const month = monthFromNow(-1);
    const session = await start(api, lia.token, lia.plan.workouts[0].id);
    await complete(api, lia.token, session);
    await api.query('UPDATE training_sessions SET day = $2 WHERE id = $1', [
      session.id,
      `${month}-15`,
    ]);

    const [year, number] = month.split('-').map(Number);
    const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
    for (const [path, token] of [
      [FREQUENCY, lia.token],
      [frequencyPath(lia.id), ana.token],
    ]) {
      const previous = await get(`${path}?month=${month}`, token);
      expect(previous.body.frequency).toMatchObject({
        month,
        firstMonth: monthFromNow(-3),
        until: `${month}-${days}`,
        completed: 1,
        expected: Math.round((days * 30) / 7) / 10,
      });
      for (const out of [monthFromNow(1), monthFromNow(-4)]) {
        const refused = await get(`${path}?month=${out}`, token);
        expect(refused.status).toBe(400);
        expect(refused.body.code).toBe('month_out_of_range');
      }
      for (const invalid of ['2026-13', '2026-1', 'abc', '']) {
        expect((await get(`${path}?month=${invalid}`, token)).status).toBe(400);
      }
    }
  });

  it('keeps each student to their own side and organization', async () => {
    const lia = await studentWithPlan(api, ana);
    const path = frequencyPath(lia.id);

    const foreign = await get(path, bruno.token);
    expect(foreign.status).toBe(404);
    expect(foreign.body.message).toBe('Student not found');
    expect((await get(path, lia.token)).status).toBe(401);
    expect((await get(FREQUENCY, ana.token)).status).toBe(401);

    await api.request('POST', `/organization/students/${lia.id}/suspend`, {
      token: ana.token,
    });
    expect((await get(FREQUENCY, lia.token)).status).toBe(401);
    const suspended = await get(path, ana.token);
    expect(suspended.body.frequency).toMatchObject({
      expected: 0,
      percent: null,
    });
    // No date of the suspension goes out.
    expect(Object.keys(suspended.body.frequency).sort()).toEqual([
      'completed',
      'currentMonth',
      'expected',
      'firstMonth',
      'month',
      'percent',
      'until',
    ]);
  });

  it('has nothing for a pending invite, even with a plan', async () => {
    const exercise = await create(api, ana.token);
    const second = await create(api, ana.token);
    const { id } = await invite(api, ana);
    await assign(api, ana.token, id, twoWorkouts(exercise.id, second.id));

    const response = await get(frequencyPath(id), ana.token);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ frequency: null });
  });
});
