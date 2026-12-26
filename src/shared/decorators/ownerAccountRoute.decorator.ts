import { applyDecorators, SetMetadata } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { OwnerAccountPolicy } from '@shared/polices/ownerAccount.policy';

/** Lets the route inventory test recognize account routes of the owner. */
export const OWNER_ACCOUNT_ROUTE_KEY = 'premiumfit:ownerAccountRoute';

/** The account of the signed-in owner, before or without an organization check. */
export function OwnerAccountRoute() {
  return applyDecorators(
    SetMetadata(OWNER_ACCOUNT_ROUTE_KEY, true),
    Can(OwnerAccountPolicy, 'access'),
  );
}
