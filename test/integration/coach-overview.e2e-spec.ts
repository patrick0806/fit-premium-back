import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { complete, mark, start, studentWithPlan } from './support/sessions';
import type { Coach } from './support/studentFlow';
import { createCoach } from './support/training';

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

const overview = (token?: string) =>
  api.request('GET', '/organization/overview', { token });

describe('coach overview', () => {
  it('shows the students and sessions of the own organization only', async () => {
    const lia = await studentWithPlan(api, ana);
    const rui = await studentWithPlan(api, bruno, { email: 'rui@example.com' });
    for (const student of [lia, rui]) {
      const session = await start(
        api,
        student.token,
        student.plan.workouts[0].id,
      );
      await mark(api, student.token, session, 0, 1, { loadKg: 50, reps: 10 });
      await complete(api, student.token, session);
    }

    const { status, body } = await overview(ana.token);

    expect(status).toBe(200);
    expect(body.week.total).toBe(1);
    expect(body.students).toHaveLength(1);
    expect(body.students[0].planName).not.toBeNull();
    expect(body.recentSessions).toHaveLength(1);
    expect(body.recentSessions[0].status).toBe('COMPLETED');
  });

  it('tells the progress of an own student and hides the others', async () => {
    const lia = await studentWithPlan(api, ana);
    const { body } = await overview(ana.token);
    const path = `/organization/students/${body.students[0].studentId}/progress`;

    const own = await api.request('GET', path, { token: ana.token });
    const other = await api.request('GET', path, { token: bruno.token });

    expect(own.status).toBe(200);
    expect(own.body.streak).not.toBeNull();
    expect(other.status).toBe(404);
    expect((await api.request('GET', path, { token: lia.token })).status).toBe(
      401,
    );
  });

  it('refuses a visitor and a student', async () => {
    const lia = await studentWithPlan(api, ana);

    expect((await overview()).status).toBe(401);
    expect((await overview(lia.token)).status).toBe(401);
  });

  it('tells who stopped training, only of the own organization', async () => {
    const lia = await studentWithPlan(api, ana);
    await studentWithPlan(api, bruno, { email: 'rui@example.com' });
    expect((await overview(ana.token)).body.inactive).toEqual([]);

    await api.query(
      `UPDATE students SET activated_at = now() - interval '10 days'`,
    );
    await api.query(
      `UPDATE student_training_frequencies
       SET effective_from = now() - interval '10 days'`,
    );

    const { body } = await overview(ana.token);
    expect(body.inactive).toEqual([
      expect.objectContaining({ days: 10, lastCompletedDay: null }),
    ]);
    expect(body.inactive[0].studentId).toBe(lia.id);

    const session = await start(api, lia.token, lia.plan.workouts[0].id);
    await mark(api, lia.token, session, 0, 1, { loadKg: 50, reps: 10 });
    await complete(api, lia.token, session);
    expect((await overview(ana.token)).body.inactive).toEqual([]);

    // The last session counts even when older than the weeks on screen.
    await api.query(`UPDATE training_sessions SET day = day - 60`);
    await api.query(
      `UPDATE students SET activated_at = now() - interval '90 days'`,
    );
    await api.query(
      `UPDATE student_training_frequencies
       SET effective_from = now() - interval '90 days'`,
    );
    expect((await overview(ana.token)).body.inactive).toEqual([
      expect.objectContaining({ days: 60 }),
    ]);
  });
});
