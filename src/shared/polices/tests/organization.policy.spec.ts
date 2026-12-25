import { describe, expect, it } from 'vitest';
import { UserRole } from '@config/database/schema';
import { OrganizationPolicy } from '../organization.policy';

const policy = new OrganizationPolicy();

describe('OrganizationPolicy.access', () => {
  it('allows the owner of an organization', () => {
    expect(policy.access({ role: UserRole.USER, organizationId: 'org-1' })).toBe(true);
  });

  it.each([
    ['a platform admin', { role: UserRole.ADMIN, organizationId: null }],
    ['an admin that has an organization', { role: UserRole.ADMIN, organizationId: 'org-1' }],
    ['an account without organization', { role: UserRole.USER, organizationId: null }],
    ['no user', null],
  ])('denies %s', (_label, user) => {
    expect(policy.access(user)).toBe(false);
  });
});
