import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { createTenant, seedStudents } from './support/students';

const BASE = '/organization/students';

describe('students administration', () => {
  let api: TestApp;
  let token: string;
  let organizationId: string;

  beforeAll(async () => {
    api = await createTestApp();
  });

  beforeEach(async () => {
    await api.reset();
    ({ token, organizationId } = await createTenant(api));
    api.mailbox.clear();
  });

  afterAll(() => api.close());

  const register = async (name: string, email: string, extra: object = {}) => {
    const response = await api.request('POST', BASE, {
      token,
      body: { name, email, ...extra },
    });
    expect(response.status).toBe(201);
    return response.body;
  };

  const list = async (query = '') =>
    (await api.request('GET', `${BASE}${query}`, { token })).body;

  const names = async (query: string) =>
    (await list(query)).content.map((student: { name: string }) => student.name);

  it('searches ignoring case and accents, with % and _ as themselves', async () => {
    await register('João Lima', 'joao@example.com');
    await register('Joana Dias', 'joana_dias@example.com');
    await register('Ana 100% Souza', 'ana@aluno.example.com');
    await api.query(
      "UPDATE students SET status = 'SUSPENDED' WHERE name = 'Joana Dias'",
    );

    expect(await names('?search=joa&status=PENDING')).toEqual(['João Lima']);
    expect(await names('?search=JOÃO')).toEqual(['João Lima']);
    expect(await names('?search=%25')).toEqual(['Ana 100% Souza']);
    expect(await names('?search=_')).toEqual(['Joana Dias']);
    expect(await names('?search=nobody')).toEqual([]);
    expect(await names('')).toEqual([
      'Ana 100% Souza',
      'Joana Dias',
      'João Lima',
    ]);
    expect(await names('?sort=recent&pageSize=1')).toEqual(['Ana 100% Souza']);
    expect(await list('?search=joa&pageSize=1&page=2')).toMatchObject({
      totalElements: 2,
      totalPages: 2,
      totals: { PENDING: 2, ACTIVE: 0, SUSPENDED: 1 },
    });
  });

  it('never lists the note or the password', async () => {
    const { id } = await register('João Lima', 'joao@example.com');
    const saved = await api.request('PUT', `${BASE}/${id}/notes`, {
      token,
      body: { notes: 'Dor no joelho\nEvitar saltos' },
    });

    expect(saved.body.notes).toBe('Dor no joelho\nEvitar saltos');
    expect(JSON.stringify(await list())).not.toContain('joelho');
    expect(Object.keys((await list()).content[0])).not.toContain('password');
  });

  it('invites by email in the name of the brand only', async () => {
    const student = await register('João Lima', 'joao@example.com');
    const [mail] = api.mailbox.filter({ to: 'joao@example.com' });

    expect(student).toMatchObject({
      inviteSent: true,
      status: 'PENDING',
      invite: { state: 'VALID' },
    });
    expect(mail.subject).toBe('Seu convite de Ana Souza Personal');
    expect(mail.from).toMatchObject({ name: 'Ana Souza Personal' });
    expect(mail.html).toContain('Ana Souza Personal');
    expect(mail.html).toContain('24 horas');
    expect(JSON.stringify(mail)).not.toContain('Premium Fit');
    expect(mail.link('/convite').pathname).toBe(
      '/p/ana-souza-personal/aluno/convite',
    );
  });

  it('waits a minute to resend and reads expired links as expired', async () => {
    const { id } = await register('João Lima', 'joao@example.com');
    const resend = () => api.request('POST', `${BASE}/${id}/invite`, { token });

    expect((await resend()).body.code).toBe('invite_too_soon');

    await api.query(
      "UPDATE student_links SET created_at = now() - interval '3 hours', expires_at = now() - interval '1 hour'",
    );
    expect((await list()).content[0].invite.state).toBe('EXPIRED');
    expect((await resend()).body).toMatchObject({
      inviteSent: true,
      invite: { state: 'VALID' },
    });
  });

  it('keeps both channels, dropping them as the contacts change', async () => {
    const { id } = await register('João Lima', 'joao@example.com', {
      phoneNumber: '(11) 98765-4321',
    });
    const whatsapp = await api.request(
      'POST',
      `${BASE}/${id}/invite/whatsapp`,
      {
        token,
      },
    );
    const purposes = async () =>
      (
        await api.query<{ purpose: string }>(
          'SELECT purpose FROM student_links ORDER BY purpose',
        )
      ).map((row) => row.purpose);

    expect(whatsapp.body).toMatchObject({ phoneNumber: '11987654321' });
    expect(whatsapp.body.message).toContain('/convite?token=');
    expect(await purposes()).toEqual(['INVITE_EMAIL', 'INVITE_WHATSAPP']);

    const update = (body: object) =>
      api.request('PATCH', `${BASE}/${id}`, { token, body });
    await update({ phoneNumber: '21987654321' });
    expect(await purposes()).toEqual(['INVITE_EMAIL']);

    api.mailbox.clear();
    const changed = await update({ email: 'certo@example.com' });
    expect(changed.body).toMatchObject({
      inviteSent: true,
      email: 'certo@example.com',
    });
    expect(api.mailbox.filter({ to: 'certo@example.com' })).toHaveLength(1);
    expect(await purposes()).toEqual(['INVITE_EMAIL']);
  });

  it('refuses repeated contacts, keeping the invites', async () => {
    const phone = { phoneNumber: '11987654321' };
    await register('João Lima', 'joao@example.com', phone);
    const other = await register('Ana Souza', 'aluna@example.com');
    const send = (method: 'POST' | 'PATCH', path: string, body: object) =>
      api.request(method, path, { token, body });

    const sameEmail = await send('POST', BASE, {
      name: 'Outro',
      email: 'JOAO@example.com',
    });
    const samePhone = await send('POST', BASE, {
      name: 'Outro',
      email: 'outro@example.com',
      phoneNumber: '+55 11 98765-4321',
    });
    const edited = await send('PATCH', `${BASE}/${other.id}`, phone);
    const email = await send('PATCH', `${BASE}/${other.id}`, {
      email: 'joao@example.com',
    });

    expect(
      [sameEmail, samePhone, edited, email].map((r) => r.body.code),
    ).toEqual([
      'student_email_taken',
      'student_phone_taken',
      'student_phone_taken',
      'student_email_taken',
    ]);
    expect(await api.query('SELECT 1 FROM student_links')).toHaveLength(2);
  });

  it('suspends and reactivates, ending the sessions', async () => {
    const [id] = await seedStudents(api, organizationId, 'ACTIVE', 1);
    await api.query(
      `INSERT INTO auth_refresh_token_families (id, user_id, family_expires_at)
       VALUES ('f1', $1, now() + interval '1 day')`,
      [`student:${id}`],
    );

    const suspended = await api.request('POST', `${BASE}/${id}/suspend`, {
      token,
    });
    const [family] = await api.query(
      'SELECT revoked FROM auth_refresh_token_families WHERE id = $1',
      ['f1'],
    );
    const reactivated = await api.request('POST', `${BASE}/${id}/reactivate`, {
      token,
    });

    expect(suspended.body.status).toBe('SUSPENDED');
    expect(family.revoked).toBe(true);
    expect(reactivated.body.status).toBe('ACTIVE');
  });

  it('deletes the record, the links and the sessions', async () => {
    const { id } = await register('João Lima', 'joao@example.com');
    await api.query(
      `INSERT INTO auth_refresh_token_families (id, user_id, family_expires_at)
       VALUES ('f1', $1, now() + interval '1 day')`,
      [`student:${id}`],
    );
    await api.query(
      `INSERT INTO auth_refresh_tokens (id, family_id, user_id, expires_at)
       VALUES ('t1', 'f1', $1, now() + interval '1 day')`,
      [`student:${id}`],
    );

    const removed = await api.request('DELETE', `${BASE}/${id}`, { token });
    const left = await api.query(
      `SELECT id::text FROM students WHERE id = $1
       UNION ALL SELECT id FROM student_links
       UNION ALL SELECT id FROM auth_refresh_tokens WHERE user_id = $2
       UNION ALL SELECT id FROM auth_refresh_token_families WHERE user_id = $2`,
      [id, `student:${id}`],
    );

    expect(removed.status).toBe(204);
    expect(left).toEqual([]);
    expect((await register('João', 'joao@example.com')).id).not.toBe(id);
  });

  it('treats a student of another organization as unknown', async () => {
    const { id } = await register('João Lima', 'joao@example.com', {
      phoneNumber: '11987654321',
    });
    const other = await createTenant(api, { email: 'bia@example.com' });
    const calls = [
      ['GET', ''],
      ['PATCH', '', { name: 'Outro' }],
      ['PUT', '/notes', { notes: 'x' }],
      ['POST', '/invite'],
      ['POST', '/invite/whatsapp'],
      ['POST', '/suspend'],
      ['POST', '/reactivate'],
      ['DELETE', ''],
    ] as const;

    for (const [method, path, body] of calls) {
      const response = await api.request(method, `${BASE}/${id}${path}`, {
        token: other.token,
        body,
      });
      expect([method, path, response.status]).toEqual([method, path, 404]);
    }
    expect((await list()).content[0].name).toBe('João Lima');
    expect(
      (await api.request('GET', BASE, { token: other.token })).body.content,
    ).toEqual([]);
  });
});
