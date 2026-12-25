import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { resolveStudent } from '@shared/decorators/currentStudent.decorator';
import { accessUnavailable } from '@shared/subscriptions/errors';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

/** A blocked organization stops its students, without mentioning billing. */
@Injectable()
export class StudentAccessGuard implements CanActivate {
  constructor(private readonly access: SubscriptionAccessService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { organizationId } = resolveStudent(undefined, context);
    if (await this.access.isOrganizationBlocked(organizationId)) {
      throw accessUnavailable();
    }
    return true;
  }
}
