import { Logger } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MaskingLogger } from '../../src/shared/logging/maskingLogger';
import { createTestApp, PASSWORD, type TestApp } from './support/app';
import { captureLogs } from './support/logs';
import {
  accept,
  createCoach,
  invite,
  studentSignIn,
} from './support/studentFlow';
import { uploadVideo } from './support/exercises';
import {
  complete,
  FREQUENCY,
  frequencyPath,
  historyPath,
  mark,
  SESSIONS,
  start,
  studentWithPlan,
} from './support/sessions';

let api: TestApp;
const { lines, start: captureOutput } = captureLogs();
beforeAll(async () => {
  api = await createTestApp();
  captureOutput();
  await api.reset();
});
afterAll(async () => {
  vi.restoreAllMocks();
  await api.close();
});

describe('logs of authentication', () => {
  it('never contain password, token or single-use link', async () => {
    const newPassword = 'another-password-456';
    const post = (path: string, body: object) =>
      api.request('POST', path, { body });

    const owner = await api.createOwner({}, false);
    await post('/auth/sign-up', api.signUpBody()); // duplicate
    await post('/auth/sign-up', api.signUpBody({ password: 'short7!' })); // invalid
    const signedIn = await post('/auth/sign-in', {
      login: owner.email,
      password: PASSWORD,
    });
    await post('/auth/sign-in', {
      login: owner.email,
      password: 'wrong-secret-789',
    });
    const verifyToken = await api.linkToken(owner.email, '/verificar-email');
    await post('/auth/mail/verify', { token: verifyToken });
    await post('/auth/mail/verify', { token: verifyToken }); // spent
    await post('/auth/password/forgot', { email: owner.email });
    const resetToken = await api.linkToken(owner.email, '/redefinir-senha');
    await post('/auth/password/reset', {
      token: resetToken,
      password: newPassword,
    });
    await post('/auth/password/reset', {
      token: resetToken,
      password: newPassword,
    }); // spent
    const again = await post('/auth/sign-in', {
      login: owner.email,
      password: newPassword,
    });
    await api.request('PUT', '/auth/me/password', {
      token: again.body.accessToken,
      body: {
        currentPassword: 'wrong-current-321',
        newPassword: 'changed-password-654',
      },
    });
    await api.request('PUT', '/auth/me/password', {
      token: again.body.accessToken,
      body: {
        currentPassword: newPassword,
        newPassword: 'changed-password-654',
      },
    });

    const output = lines.join('\n');
    expect(output).toContain('/api/v1/auth/me/password');
    // Proves the capture works: requests and errors were recorded.
    expect(output).toContain('/api/v1/auth/sign-up');
    expect(output).toContain('/api/v1/auth/password/reset');
    for (const secret of [
      PASSWORD,
      newPassword,
      'short7!',
      'wrong-secret-789',
      'wrong-current-321',
      'changed-password-654',
      verifyToken,
      resetToken,
      owner.token,
      owner.refresh,
      signedIn.body.accessToken,
      signedIn.refresh!,
      '?token=',
      '$argon2',
      '$scrypt',
    ]) {
      expect(output).not.toContain(secret);
    }
  });
});

describe('logs of students', () => {
  it('never contain password, link, contact or note', async () => {
    await api.reset();
    lines.length = 0;
    const coach = await createCoach(api);
    const { id, token } = await invite(api, coach, 'segredo@aluno.test', {
      name: 'Zuleica Sigilosa',
      phoneNumber: '11912345678',
    });
    const call = (
      method: 'GET' | 'POST' | 'PUT',
      path: string,
      body?: object,
    ) => api.request(method, path, { token: coach.token, body });

    await call('GET', '/organization/students?search=segredo%40aluno.test');
    await call('GET', '/organization/students?search=Zuleica&status=NOPE');
    await call('PUT', `/organization/students/${id}/notes`, {
      notes: 'hernia-de-disco',
    });
    const whatsapp = await call(
      'POST',
      `/organization/students/${id}/invite/whatsapp`,
    );
    await call('POST', `/organization/students/${id}/invite`);
    const student = await accept(api, coach, token, 'senha-do-aluno-1');
    await accept(api, coach, token, 'curta7!');
    await studentSignIn(api, coach, 'segredo@aluno.test', 'errada-do-aluno-2');
    await api.request('POST', '/student-auth/password/forgot', {
      body: { slug: coach.slug, email: 'segredo@aluno.test' },
    });
    const resetToken = await api.linkToken(
      'segredo@aluno.test',
      '/redefinir-senha',
    );

    await api.request('PUT', '/student/me/password', {
      token: student.body.accessToken,
      body: {
        currentPassword: 'senha-do-aluno-1',
        newPassword: 'trocada-do-aluno-3',
      },
    });

    const output = lines.join('\n');
    expect(output).toContain('/api/v1/student/me/password');
    expect(output).toContain('/api/v1/student-auth/sign-in');
    for (const secret of [
      'segredo',
      'Zuleica',
      '11912345678',
      'hernia-de-disco',
      'senha-do-aluno-1',
      'curta7!',
      'errada-do-aluno-2',
      'trocada-do-aluno-3',
      token,
      resetToken,
      new URL(whatsapp.body.message.split(' ').pop()).searchParams.get('token'),
      student.body.accessToken,
      student.studentRefresh,
      '?token=',
    ]) {
      expect(output).not.toContain(secret);
    }
  });
});

describe('logs of an unexpected failure', () => {
  it('answer the usual envelope and keep the data out of the log', async () => {
    await api.reset();
    const coach = await createCoach(api);
    const { id } = await invite(api, coach, 'antes@aluno.test');
    // A real refusal of the database, whose message carries the parameters.
    await api.query(
      `ALTER TABLE students ADD CONSTRAINT forced_failure
         CHECK (name <> 'Falha Provocada' AND notes IS DISTINCT FROM 'nota-reservada')
         NOT VALID`,
    );
    try {
      lines.length = 0;
      const created = await api.request('POST', '/organization/students', {
        token: coach.token,
        body: {
          name: 'Falha Provocada',
          email: 'falha@aluno.test',
          phoneNumber: '11955554444',
        },
      });
      const noted = await api.request(
        'PUT',
        `/organization/students/${id}/notes`,
        { token: coach.token, body: { notes: 'nota-reservada' } },
      );

      for (const response of [created, noted]) {
        expect(response.status).toBe(500);
        expect(response.body).toMatchObject({
          status: 500,
          error: 'Internal Server Error',
          message: 'Internal server error',
        });
      }
      const output = lines.join('\n');
      // The type, the database code and the place are what is needed.
      expect(output).toContain('23514');
      expect(output).toContain('students.repository');
      expect(output).toContain('/api/v1/organization/students/:id/notes');
      for (const secret of [
        'Falha Provocada',
        'falha@aluno.test',
        '11955554444',
        'nota-reservada',
        'Failed query',
        'params',
      ]) {
        expect(output).not.toContain(secret);
      }
    } finally {
      await api.query('ALTER TABLE students DROP CONSTRAINT forced_failure');
    }
  });
});

describe('logs of training sessions', () => {
  it('never contain records, exercise names or signed addresses', async () => {
    await api.reset();
    lines.length = 0;
    const coach = await createCoach(api);
    const video = await uploadVideo(api, coach.token);
    const lia = await studentWithPlan(api, coach, {
      exercise: { mediaId: video.id, name: 'Exercicio-sigiloso' },
    });
    const session = await start(api, lia.token, lia.plan.workouts[0].id);
    const values = { loadKg: 137.25, reps: 773 };
    await mark(api, lia.token, session, 0, 1, values);
    await mark(api, lia.token, session, 0, 2, { loadKg: 4123.5 }); // invalid
    const media = await api.request(
      'GET',
      `${SESSIONS}/${session.id}/exercises/${session.exercises[0].id}/media`,
      { token: lia.token },
    );
    await api.signed('GET', media.body.url);
    await complete(api, lia.token, session);
    await mark(api, lia.token, session, 0, 3, values); // closed
    await api.request('GET', historyPath(lia.id), { token: coach.token });
    await api.request('GET', FREQUENCY, { token: lia.token });
    await api.request('GET', frequencyPath(lia.id), { token: coach.token });

    const output = lines.join('\n');
    expect(output).toContain('/api/v1/student/training-sessions');
    const signature = new URL(media.body.url).search.slice(1).split('&');
    for (const secret of [
      'Exercicio-sigiloso',
      '"percent"',
      '"expected"',
      '137.25',
      '4123.5',
      '"reps"',
      '"loadKg":137',
      ...signature,
    ]) {
      expect(output).not.toContain(secret);
    }
  });
});

describe('the logger of the application', () => {
  it('masks what the error filters and the interceptor record', async () => {
    await api.reset();
    const coach = await createCoach(api);
    const written: string[] = [];
    const keep = (chunk: unknown) => {
      written.push(String(chunk));
      return true;
    };
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(keep);
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(keep);
    Logger.overrideLogger(new MaskingLogger());
    try {
      // The path reaches the success log and the refusal as it was typed.
      const missing = await api.request(
        'GET',
        '/organization/students/lia@aluno.test',
        { token: coach.token },
      );
      const absent = await api.request('GET', '/nada/11987654321');
      new Logger('Probe').warn('Contato: (11) 98765-4321, lia@aluno.test');

      expect(absent.body.path).toContain('11987654321');
      expect(missing.status).toBeGreaterThanOrEqual(400);
      const output = written.join('');
      expect(output).toContain('l***@aluno.test');
      expect(output).not.toContain('lia@aluno.test');
      expect(output).not.toContain('11987654321');
      expect(output).not.toContain('98765-4321');
    } finally {
      out.mockRestore();
      err.mockRestore();
      captureOutput();
    }
  });
});
