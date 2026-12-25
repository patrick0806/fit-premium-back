import {
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import type { AuthUser } from '@shared/interfaces/authUser.interface';

/** Fails closed: a route without `@OrganizationRoute()` never gets an empty tenant. */
export function resolveOrganizationId(_data: unknown, context: ExecutionContext): string {
  const { user } = context.switchToHttp().getRequest<{ user?: AuthUser }>();
  if (!user?.organizationId) {
    throw new ForbiddenException();
  }
  return user.organizationId;
}

/** Tenant of the authenticated account. */
export const CurrentOrganizationId = createParamDecorator(resolveOrganizationId);
