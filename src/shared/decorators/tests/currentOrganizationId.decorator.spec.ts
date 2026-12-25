import { describe, expect, it } from 'vitest';
import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { resolveOrganizationId } from '../currentOrganizationId.decorator';

const contextOf = (user: unknown) =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({
        user,
        // Client-controlled values that must be ignored.
        params: { organizationId: 'other' },
        headers: { organizationid: 'other' },
        body: { organizationId: 'other' },
      }),
    }),
  }) as unknown as ExecutionContext;

describe('CurrentOrganizationId', () => {
  it('returns the organization of the authenticated user', () => {
    expect(resolveOrganizationId(undefined, contextOf({ organizationId: 'org-1' }))).toBe('org-1');
  });

  it.each([
    ['no user', undefined],
    ['an account without organization', { organizationId: null }],
  ])('fails with %s', (_label, user) => {
    expect(() => resolveOrganizationId(undefined, contextOf(user))).toThrow(ForbiddenException);
  });
});
