import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import type { Coach } from './support/studentFlow';
import { studentOperations } from './support/students';
import { activeStudent, createCoach } from './support/training';

let api: TestApp;
let ana: Coach & { organizationId: string };
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(async () => {
  await api.reset();
  ana = await createCoach(api);
});

const post = (studentId: string, action: 'suspend' | 'reactivate') =>
  api.request('POST', `/organization/students/${studentId}/${action}`, {
    token: ana.token,
  });
const periods = () =>
  api.query<{ started_at: Date; ended_at: Date | null }>(
    'SELECT * FROM student_suspensions ORDER BY started_at',
  );

describe('suspension periods', () => {
  it('records each suspension once, from start to end', async () => {
    const lia = await activeStudent(api, ana);
    expect(await periods()).toHaveLength(0);

    await post(lia.id, 'suspend');
    const [opened] = await periods();
    expect(opened.ended_at).toBeNull();

    expect((await post(lia.id, 'suspend')).status).toBeLessThan(300);
    expect(await periods()).toEqual([opened]);

    await post(lia.id, 'reactivate');
    const [closed] = await periods();
    expect(closed.started_at).toEqual(opened.started_at);
    expect(closed.ended_at!.getTime()).toBeGreaterThanOrEqual(
      closed.started_at.getTime(),
    );

    await post(lia.id, 'suspend');
    expect(await periods()).toHaveLength(2);
  });

  it('reactivates who has no open period', async () => {
    const lia = await activeStudent(api, ana);
    await post(lia.id, 'suspend');
    await api.query('DELETE FROM student_suspensions');

    expect((await post(lia.id, 'reactivate')).status).toBeLessThan(300);
    expect(await periods()).toHaveLength(0);
  });

  it('keeps status and period together under concurrency', async () => {
    const lia = await activeStudent(api, ana);
    const { suspend, reactivate } = studentOperations(api);
    const run = (operation: typeof suspend | typeof reactivate) =>
      operation.execute(ana.organizationId, lia.id);

    for (let round = 0; round < 10; round++) {
      await run(suspend);
      await Promise.all([run(reactivate), run(suspend), run(suspend)]);

      const [{ status }] = await api.query<{ status: string }>(
        'SELECT status FROM students WHERE id = $1',
        [lia.id],
      );
      const open = (await periods()).filter((period) => !period.ended_at);
      expect(open).toHaveLength(status === 'SUSPENDED' ? 1 : 0);
      await run(reactivate);
    }
  });

  it('erases the periods with the student', async () => {
    const lia = await activeStudent(api, ana);
    await post(lia.id, 'suspend');
    await post(lia.id, 'reactivate');
    await post(lia.id, 'suspend');

    await api.request('DELETE', `/organization/students/${lia.id}`, {
      token: ana.token,
    });

    expect(await periods()).toHaveLength(0);
  });
});
