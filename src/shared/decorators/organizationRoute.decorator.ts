import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { Authenticate } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ALLOW_BLOCKED_KEY, SubscriptionGuard } from '@shared/guards/subscription.guard';
import { OrganizationPolicy } from '@shared/polices';

/** Lets the route inventory test recognize tenant routes. */
export const ORGANIZATION_ROUTE_KEY = 'premiumfit:organizationRoute';

/**
 * Every route that reads or writes private data of an organization: signed in,
 * verified email, owner of an organization and subscription not blocked. Read
 * the tenant with `@CurrentOrganizationId()`, never from anything the client
 * sends. `allowBlocked` lifts only the subscription check.
 */
export function OrganizationRoute({ allowBlocked = false } = {}) {
  return applyDecorators(
    SetMetadata(ORGANIZATION_ROUTE_KEY, true),
    SetMetadata(ALLOW_BLOCKED_KEY, allowBlocked),
    Authenticate({ verifiedEmail: true }),
    Can(OrganizationPolicy, 'access'),
    UseGuards(SubscriptionGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'No valid session.' }),
    ApiForbiddenResponse({
      description:
        'Email not verified (`code: email_unverified`) or account without an organization.',
    }),
    ...(allowBlocked
      ? []
      : [
          ApiResponse({
            status: 402,
            description: 'Organization blocked (`code: subscription_required`).',
          }),
        ]),
  );
}
