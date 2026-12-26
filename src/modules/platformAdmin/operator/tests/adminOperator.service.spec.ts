import { describe, expect, it, vi } from 'vitest';
import {
  AdminCommandRefused,
  AdminOperatorService,
} from '../adminOperator.service';
import { runAdminCommand } from '../command';

const NOW = new Date('2027-01-10T12:00:00Z');
const TOMORROW = new Date('2027-01-11T12:00:00Z');

function setup(account: object | null = { id: 'a1', role: 'ADMIN' }) {
  const repository = {
    findByEmail: vi.fn().mockResolvedValue(account),
    create: vi.fn(),
    disable: vi.fn(),
    reset: vi.fn(),
  };
  const hasher = { hash: vi.fn().mockResolvedValue('hash') };
  const service = new AdminOperatorService(repository as never, hasher);
  return { service, repository, hasher };
}

describe('AdminOperatorService', () => {
  it('creates an administrator with a temporary password and 24 hours', async () => {
    const { service, repository, hasher } = setup(null);

    const password = await service.create(' Ada@Example.com ', 'Ada', NOW);

    expect(password.length).toBeGreaterThanOrEqual(20);
    expect(hasher.hash).toHaveBeenCalledWith(password);
    expect(repository.create).toHaveBeenCalledWith({
      email: 'ada@example.com',
      name: 'Ada',
      passwordHash: 'hash',
      enrollmentExpiresAt: TOMORROW,
    });
  });

  it.each([
    ['the email of an owner', 'ana@example.com', 'Ana'],
    ['an invalid email', 'ana', 'Ana'],
    ['no name', 'new@example.com', ' '],
  ])('refuses %s and writes nothing', async (_case, email, name) => {
    const { service, repository } = setup(
      name === 'Ana' ? { id: 'u1', role: 'USER' } : null,
    );

    await expect(service.create(email, name)).rejects.toBeInstanceOf(
      AdminCommandRefused,
    );
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('disables and resets only administrators', async () => {
    const admin = setup();
    await admin.service.disable('ada@example.com');
    await admin.service.reset('ada@example.com', NOW);
    expect(admin.repository.disable).toHaveBeenCalledWith('a1');
    expect(admin.repository.reset).toHaveBeenCalledWith('a1', 'hash', TOMORROW);

    for (const account of [null, { id: 'u1', role: 'USER' }]) {
      const other = setup(account);
      await expect(other.service.disable('x@example.com')).rejects.toBeInstanceOf(
        AdminCommandRefused,
      );
      await expect(other.service.reset('x@example.com')).rejects.toBeInstanceOf(
        AdminCommandRefused,
      );
      expect(other.repository.disable).not.toHaveBeenCalled();
      expect(other.repository.reset).not.toHaveBeenCalled();
    }
  });

  it('runs the commands and shows the usage for anything else', async () => {
    const { service } = setup();
    const lines: string[] = [];
    const print = (line: string) => lines.push(line);

    await runAdminCommand(['disable', 'ada@example.com'], service, print);
    await runAdminCommand(['reset', 'ada@example.com'], service, print);
    await runAdminCommand(
      ['create', 'new@example.com', 'New'],
      setup(null).service,
      print,
    );

    expect(lines).toHaveLength(3);
    for (const args of [[], ['create', 'a@b.co'], ['delete', 'a@b.co']]) {
      await expect(runAdminCommand(args, service, print)).rejects.toThrow(
        'Usage:',
      );
    }
  });
});
