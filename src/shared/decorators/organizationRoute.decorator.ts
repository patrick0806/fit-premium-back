import { applyDecorators, SetMetadata } from '@nestjs/common';
import { Authenticate } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { OrganizationPolicy } from '@shared/polices';

/** Lets the route inventory test recognize tenant routes. */
export const ORGANIZATION_ROUTE_KEY = 'premiumfit:organizationRoute';

/**
 * Every route that reads or writes private data of an organization: signed in,
 * verified email and owner of an organization. Read the tenant with
 * `@CurrentOrganizationId()`, never from anything the client sends. The
 * subscription check will be added here.
 */
export function OrganizationRoute() {
  return applyDecorators(
    SetMetadata(ORGANIZATION_ROUTE_KEY, true),
    Authenticate({ verifiedEmail: true }),
    Can(OrganizationPolicy, 'access'),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'No valid session.' }),
    ApiForbiddenResponse({
      description:
        'Email not verified (`code: email_unverified`) or account without an organization.',
    }),
  );
}
