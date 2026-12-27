import {
  AUTHENTICATION_METADATA,
  AUTHENTICATION_PUBLIC,
} from '../../node_modules/@nestjs/authentication/dist/authentication.constants.js';
import { RequestMethod } from '@nestjs/common';
import { MODULE_PATH, PATH_METADATA, METHOD_METADATA } from '@nestjs/common/internal';
import { ModulesContainer, MetadataScanner } from '@nestjs/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORGANIZATION_ROUTE_KEY } from '../../src/shared/decorators/organizationRoute.decorator';
import { ADMIN_ROUTE_KEY } from '../../src/shared/decorators/adminRoute.decorator';
import { OWNER_ACCOUNT_ROUTE_KEY } from '../../src/shared/decorators/ownerAccountRoute.decorator';
import { STUDENT_ROUTE_KEY } from '../../src/shared/decorators/studentRoute.decorator';
import { ALLOW_BLOCKED_KEY } from '../../src/shared/guards/subscription.guard';
import { createTestApp, type TestApp } from './support/app';

/**
 * Signed-in routes of the owner's account, which touch no data of an
 * organization. Adding a route here is a security decision: anything else must
 * be `@Public()`, or a tenant, student or administrator route.
 */
const ACCOUNT_ROUTES = [
  'GET auth/me',
  'PUT auth/me/contact',
  'PUT auth/me/password',
  'POST auth/me/legal-acceptances',
  'POST auth/mail/verification',
];
/** Routes of the signed-in student, under `@StudentRoute()`. */
const STUDENT_PREFIX = 'student/';
/** Routes of the platform, under `@AdminRoute()` or public sign-in. */
const ADMIN_PREFIX = 'admin/';
/** The only administrator routes that answer before the second factor. */
const ADMIN_SETUP_ROUTES = [
  'POST admin/auth/mfa/enroll',
  'POST admin/auth/mfa/confirm',
];
/** Tenant routes that answer even to a blocked organization. */
const ALLOWED_WHEN_BLOCKED = [
  'GET organization/subscription',
  // The right to leave with the data does not depend on paying.
  'GET organization/data/deletion',
  'GET organization/data/deletion/preview',
  'POST organization/data/deletion',
  'DELETE organization/data/deletion',
  'POST organization/data/export',
];
const CAN_ANYONE = 'authorization:can-anyone';

let api: TestApp;
beforeAll(async () => (api = await createTestApp()));
afterAll(() => api.close());

function listRoutes() {
  const modules = api.app.get(ModulesContainer, { strict: false });
  const scanner = new MetadataScanner();
  return [...modules.values()].flatMap((module) =>
    [...module.controllers.values()].flatMap(({ metatype }) => {
      const prototype = metatype!.prototype;
      const prefix = Reflect.getMetadata(MODULE_PATH + modules.applicationId, module.metatype) ?? '';
      return scanner.getAllMethodNames(prototype).flatMap((name) => {
        const handler = prototype[name];
        const method = Reflect.getMetadata(METHOD_METADATA, handler);
        if (method === undefined) return [];
        const path = [prefix, Reflect.getMetadata(PATH_METADATA, metatype!), Reflect.getMetadata(PATH_METADATA, handler)]
          .join('/')
          .split('/')
          .filter(Boolean)
          .join('/');
        const read = (key: string | symbol) =>
          Reflect.getMetadata(key, handler) ?? Reflect.getMetadata(key, metatype!);
        return [
          {
            route: `${RequestMethod[method]} ${path}`,
            isPublic: read(AUTHENTICATION_PUBLIC) === true,
            isTenant: read(ORGANIZATION_ROUTE_KEY) === true,
            allowsBlocked: read(ALLOW_BLOCKED_KEY) === true,
            // On a handler it would lift a tenant policy declared on the class.
            isStudent: read(STUDENT_ROUTE_KEY) === true,
            isAdmin: read(ADMIN_ROUTE_KEY) === true,
            isOwnerAccount: read(OWNER_ACCOUNT_ROUTE_KEY) === true,
            needsMfa: read(AUTHENTICATION_METADATA)?.mfa === true,
            liftsPolicy: Reflect.getMetadata(CAN_ANYONE, handler) === true,
          },
        ];
      });
    }),
  );
}

describe('route inventory', () => {
  it('finds the routes of the application', () => {
    const routes = listRoutes().map((r) => r.route);

    expect(routes).toEqual(expect.arrayContaining(['GET organization', 'GET organization/subscription', 'GET auth/me']));
  });

  it('keeps the second factor to administrators', async () => {
    const paths = listRoutes().filter((r) => /mfa/i.test(r.route));

    expect(paths.map((r) => r.route).sort()).toEqual([...ADMIN_SETUP_ROUTES].sort());
    for (const path of ['/auth/mfa/verify', '/auth/admin/mfa/enroll']) {
      expect((await api.request('POST', path, { body: {} })).status).toBe(404);
    }
  });

  it('keeps every signed-in admin route behind the second factor', () => {
    const routes = listRoutes();
    const open = routes
      .filter((r) => r.route.split(' ')[1].startsWith(ADMIN_PREFIX) && !r.isPublic)
      .filter((r) => !r.isAdmin || r.liftsPolicy || !r.needsMfa)
      .map((r) => r.route);

    expect(open.sort()).toEqual([...ADMIN_SETUP_ROUTES].sort());
    expect(routes.filter((r) => r.isAdmin && !r.route.includes(` ${ADMIN_PREFIX}`))).toEqual([]);
  });

  it('keeps every student route under its own prefix and decorator', () => {
    const mismatched = listRoutes()
      .filter((r) => r.isStudent !== r.route.split(' ')[1].startsWith(STUDENT_PREFIX))
      .map((r) => r.route);

    expect(mismatched).toEqual([]);
  });

  it('declares every route as public, tenant, student or listed account route', () => {
    const undeclared = listRoutes()
      .filter((r) => !r.isPublic)
      .filter((r) => !((r.isTenant || r.isStudent || r.isAdmin) && !r.liftsPolicy))
      .map((r) => r.route)
      .filter((route) => !ACCOUNT_ROUTES.includes(route));

    expect(undeclared).toEqual([]);
  });

  it('limits every account route to owners', () => {
    const limited = listRoutes()
      .filter((r) => r.isOwnerAccount)
      .map((r) => r.route);

    expect(limited.sort()).toEqual([...ACCOUNT_ROUTES].sort());
  });

  it('answers a blocked organization only on the listed routes', () => {
    const allowed = listRoutes()
      .filter((r) => r.allowsBlocked)
      .map((r) => r.route);

    expect(allowed).toEqual(ALLOWED_WHEN_BLOCKED);
  });
});
