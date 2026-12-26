import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';

/** One answer for every refused sign-in: nothing tells the cases apart. */
export const invalidCredentials = () =>
  new UnauthorizedException('Invalid credentials');

export const enrollmentExpired = () =>
  new ForbiddenException('The time to set up the authenticator is over', {
    errorCode: 'enrollment_expired',
  });

export const alreadyEnrolled = () =>
  new ConflictException('The authenticator is already set up', {
    errorCode: 'mfa_already_enrolled',
  });

export const codeInvalid = () =>
  new UnprocessableEntityException('Invalid code', {
    errorCode: 'code_invalid',
  });

export const passwordReused = () =>
  new UnprocessableEntityException('Choose a password of your own', {
    errorCode: 'password_reused',
  });

export const organizationNotFound = () =>
  new NotFoundException('Organization not found');

export const trialInProgress = () =>
  new ConflictException('The trial uses the Basic limit until it ends', {
    errorCode: 'trial_in_progress',
  });

export const planLimitBelowUsage = (organizations: number) =>
  new ConflictException(
    {
      message: 'Organizations have more active students than the new limit',
      details: [
        {
          message: 'Organizations above the new limit',
          additionalProperties: [{ organizations }],
        },
      ],
    },
    { errorCode: 'plan_limit_below_usage' },
  );
