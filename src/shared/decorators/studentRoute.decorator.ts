import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { Authenticate } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { StudentAccessGuard } from '@shared/guards/studentAccess.guard';
import { StudentPolicy } from '@shared/polices/student.policy';
import { StudentAuthProvider } from '@shared/students/studentAuth.provider';

/** Lets the route inventory test recognize student routes. */
export const STUDENT_ROUTE_KEY = 'premiumfit:studentRoute';

const route = (permission: 'access' | 'account') => {
  return applyDecorators(
    SetMetadata(STUDENT_ROUTE_KEY, true),
    Authenticate({ providers: [StudentAuthProvider] }),
    Can(StudentPolicy, permission),
    UseGuards(StudentAccessGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'No valid student session.' }),
    ApiForbiddenResponse({
      description: 'Organization unavailable (`code: access_unavailable`).',
    }),
  );
};

/**
 * Data of the signed-in student: an active student of an organization that is
 * not blocked. Read the identity with `@CurrentStudent()`, never from anything
 * the client sends.
 */
export const StudentRoute = () => route('access');

/** The same, also for who only has the anamnesis: account and anamnesis. */
export const StudentAccountRoute = () => route('account');
