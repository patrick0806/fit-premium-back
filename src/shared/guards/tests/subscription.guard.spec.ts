import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { subscriptionRequired } from '@shared/subscriptions/errors';
import type { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import { ALLOW_BLOCKED_KEY, SubscriptionGuard } from '../subscription.guard';

function setup(allowBlocked: boolean) {
  const handler = () => undefined;
  Reflect.defineMetadata(ALLOW_BLOCKED_KEY, allowBlocked, handler);
  const context = {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({
      getRequest: () => ({ user: { organizationId: 'org' } }),
    }),
  } as unknown as ExecutionContext;
  const assertOrganizationAllowed = vi
    .fn()
    .mockRejectedValue(subscriptionRequired());
  const guard = new SubscriptionGuard(new Reflector(), {
    assertOrganizationAllowed,
  } as unknown as SubscriptionAccessService);
  return { guard, context, assertOrganizationAllowed };
}

describe('SubscriptionGuard', () => {
  it('refuses a blocked organization with 402 and a stable code', async () => {
    const { guard, context, assertOrganizationAllowed } = setup(false);

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 402,
      errorCode: 'subscription_required',
    });
    expect(assertOrganizationAllowed).toHaveBeenCalledWith('org');
  });

  it('skips the check on a route that allows a blocked organization', async () => {
    const { guard, context, assertOrganizationAllowed } = setup(true);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(assertOrganizationAllowed).not.toHaveBeenCalled();
  });
});
