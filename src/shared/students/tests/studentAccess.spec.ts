import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { StudentAccessGuard } from '@shared/guards/studentAccess.guard';
import { resolveStudent } from '@shared/decorators/currentStudent.decorator';
import { StudentPolicy } from '@shared/polices/student.policy';
import { StudentAccessService } from '../studentAccess.service';
import { StudentAreaService } from '../studentArea.service';

const contextOf = (user: unknown) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as ExecutionContext;

const student = { kind: 'student', id: 's1', organizationId: 'org' };

describe('student access', () => {
  it('lets only a student through the policy and the identity', () => {
    const policy = new StudentPolicy();

    expect(policy.access(student)).toBe(true);
    expect(policy.access({ role: 'USER' } as never)).toBe(false);
    expect(policy.access(null)).toBe(false);
    expect(resolveStudent(undefined, contextOf(student))).toBe(student);
    expect(() => resolveStudent(undefined, contextOf({ id: 'u1' }))).toThrow();
  });

  it.each([false, true])('answers by the block being %s', async (blocked) => {
    const guard = new StudentAccessGuard({
      isOrganizationBlocked: vi.fn().mockResolvedValue(blocked),
    } as never);
    const result = guard.canActivate(contextOf(student));

    await (blocked
      ? expect(result).rejects.toMatchObject({
          status: 403,
          errorCode: 'access_unavailable',
        })
      : expect(result).resolves.toBe(true));
  });

  it('opens only a known address of an organization that is not blocked', async () => {
    const findByStudentAccessCode = vi.fn().mockResolvedValue({ id: 'org' });
    const isOrganizationBlocked = vi.fn().mockResolvedValue(false);
    const service = new StudentAccessService(
      { findByStudentAccessCode } as never,
      { isOrganizationBlocked } as never,
    );

    await expect(service.findOpen('abc123abc123')).resolves.toEqual({
      id: 'org',
    });
    await expect(service.findOpen("' OR 1=1")).resolves.toBeNull();
    expect(findByStudentAccessCode).toHaveBeenCalledTimes(1);
    isOrganizationBlocked.mockResolvedValue(true);
    await expect(service.findOpen('abc123abc123')).resolves.toBeNull();
  });

  it('builds the links on the fixed address with the brand name', async () => {
    const service = new StudentAreaService(
      {
        findById: vi
          .fn()
          .mockResolvedValue({ studentAccessCode: 'abc123abc123' }),
      } as never,
      {
        findByOrganizationId: vi
          .fn()
          .mockResolvedValue({ brand: null, organizationName: 'Ana' }),
      } as never,
      { getOrThrow: () => 'https://app.test/' } as never,
    );
    const area = await service.of('org');

    expect(area.brandName).toBe('Ana');
    expect(area.link('convite', 't')).toBe(
      'https://app.test/aluno/abc123abc123/convite?token=t',
    );
  });
});
