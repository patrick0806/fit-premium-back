import { describe, expect, it } from 'vitest';
import { UserRole } from '@config/database/schema';
import { OwnerAccountPolicy } from '../ownerAccount.policy';
import { PlatformAdminPolicy } from '../platformAdmin.policy';

describe('platform and owner account policies', () => {
  it.each([
    [{ role: UserRole.ADMIN }, true, false],
    [{ role: UserRole.USER }, false, true],
    [{}, false, false],
    [null, false, false],
  ])('%o', (user, admin, owner) => {
    expect(new PlatformAdminPolicy().access(user)).toBe(admin);
    expect(new OwnerAccountPolicy().access(user)).toBe(owner);
  });
});
