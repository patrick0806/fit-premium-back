import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { resolveOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

/** On a route that answers even to a blocked organization. */
export const ALLOW_BLOCKED_KEY = 'premiumfit:allowBlocked';

/**
 * Refuses a blocked organization with 402. Runs after the global guards, so a
 * missing session, verification or organization is reported first.
 */
@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly access: SubscriptionAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const allowed = this.reflector.getAllAndOverride<boolean>(
      ALLOW_BLOCKED_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!allowed) {
      await this.access.assertOrganizationAllowed(
        resolveOrganizationId(undefined, context),
      );
    }
    return true;
  }
}
