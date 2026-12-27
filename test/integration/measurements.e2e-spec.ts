import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { HEALTH_CONSENT_VERSION } from '../../src/shared/constants/legal';
import { createTestApp, type TestApp } from './support/app';
import { studentWithPlan } from './support/sessions';
import type { Coach } from './support/studentFlow';
import { createCoach } from './support/training';

let api: TestApp;
let ana: Coach;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());
beforeEach(async () => {
  await api.reset();
  ana = await createCoach(api);
});

const OWN = '/student/measurements';
const CONSENT = '/student/health-consent';
const of = (studentId: string) =>
  `/organization/students/${studentId}/measurements`;
const body = { day: '2026-01-10', weightKg: 70.25, waistCm: 80 };

describe('measurements', () => {
  it('needs the consent, and erases everything when withdrawn', async () => {
    const lia = await studentWithPlan(api, ana);
    const post = (token: string, path: string, values: object = body) =>
      api.request('POST', path, { token, body: values });

    expect((await post(ana.token, of(lia.id))).body.code).toBe(
      'health_consent_missing',
    );
    const accepted = await api.request('PUT', CONSENT, {
      token: lia.token,
      body: { version: HEALTH_CONSENT_VERSION },
    });
    expect(accepted.status).toBe(204);

    const byCoach = await post(ana.token, of(lia.id));
    expect(byCoach.status).toBe(201);
    expect(byCoach.body).toMatchObject({ weightKg: 70.3, author: 'COACH' });
    const own = await post(lia.token, OWN, { day: '2026-01-11', armCm: 30 });
    expect(own.status).toBe(201);
    expect(
      (
        await api.request('DELETE', `${OWN}/${byCoach.body.id}`, {
          token: lia.token,
        })
      ).status,
    ).toBe(403);
    for (const wrong of [
      { day: '2999-01-01', weightKg: 70 },
      { day: '2026-01-10' },
      { day: '2026-01-10', weightKg: 1 },
    ]) {
      expect((await post(lia.token, OWN, wrong)).status).toBe(400);
    }

    const seen = await api.request('GET', of(lia.id), { token: ana.token });
    expect(seen.body.records.map((row: any) => row.author)).toEqual([
      'STUDENT',
      'COACH',
    ]);

    const bia = await createCoach(api, 'bia@example.test');
    expect(
      (await api.request('GET', of(lia.id), { token: bia.token })).status,
    ).toBe(404);
    expect((await post(bia.token, of(lia.id))).status).toBe(404);

    await api.request('DELETE', CONSENT, { token: lia.token });
    const after = await api.request('GET', OWN, { token: lia.token });
    expect(after.body).toEqual({ consent: null, records: [] });
  });
});
