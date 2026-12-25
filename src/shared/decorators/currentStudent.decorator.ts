import {
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';

/** Fails closed: a route without `@StudentRoute()` never gets an identity. */
export function resolveStudent(
  _data: unknown,
  context: ExecutionContext,
): StudentPrincipal {
  const { user } = context
    .switchToHttp()
    .getRequest<{ user?: StudentPrincipal }>();
  if (user?.kind !== 'student') {
    throw new ForbiddenException();
  }
  return user;
}

/** The signed-in student: the only one the route may read or change. */
export const CurrentStudent = createParamDecorator(resolveStudent);
