import { applyDecorators, SetMetadata } from '@nestjs/common';
import { Authenticate } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PlatformAdminPolicy } from '@shared/polices/platformAdmin.policy';

/** Lets the route inventory test recognize administrator routes. */
export const ADMIN_ROUTE_KEY = 'premiumfit:adminRoute';

const adminRoute = (mfa: boolean) =>
  applyDecorators(
    SetMetadata(ADMIN_ROUTE_KEY, true),
    Authenticate({ mfa }),
    Can(PlatformAdminPolicy, 'access'),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'No valid administrator session.' }),
    ApiForbiddenResponse({ description: 'Not a platform administrator.' }),
  );

/**
 * Every operation of the platform: an active administrator who signed in with
 * the second factor. It may name an organization as its target.
 */
export const AdminRoute = () => adminRoute(true);

/** Only for setting up the authenticator, before there is a second factor. */
export const AdminSetupRoute = () => adminRoute(false);
