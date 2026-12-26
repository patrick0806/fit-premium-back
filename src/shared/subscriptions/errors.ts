import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

export const subscriptionRequired = () =>
  new HttpException('Subscription required', HttpStatus.PAYMENT_REQUIRED, {
    errorCode: 'subscription_required',
  });

export const studentLimitReached = () =>
  new ConflictException('Active student limit reached', {
    errorCode: 'student_limit_reached',
  });

export const studentEmailTaken = () =>
  new ConflictException('Student email already registered', {
    errorCode: 'student_email_taken',
  });

export const studentPhoneTaken = () =>
  new ConflictException('Student phone already registered', {
    errorCode: 'student_phone_taken',
  });

export const studentContactLocked = () =>
  new ConflictException('Only the student can change email and phone now', {
    errorCode: 'student_contact_locked',
  });

export const studentPhoneRequired = () =>
  new ConflictException('The student has no phone', {
    errorCode: 'student_phone_required',
  });

export const inviteTooSoon = () =>
  new HttpException(
    'An invite was just sent to this email',
    HttpStatus.TOO_MANY_REQUESTS,
    { errorCode: 'invite_too_soon' },
  );

/** Unknown, used, replaced, expired or of another organization. */
export const linkInvalid = () =>
  new BadRequestException('Invalid or expired link', {
    errorCode: 'link_invalid',
  });

export const studentSuspended = () =>
  new ForbiddenException('Access suspended', {
    errorCode: 'student_suspended',
  });

/** What a student is told of a blocked organization: nothing about billing. */
export const accessUnavailable = () =>
  new ForbiddenException('Access unavailable', {
    errorCode: 'access_unavailable',
  });

/** 422 and not 401: the session stays. */
export const passwordIncorrect = () =>
  new UnprocessableEntityException('Current password is incorrect', {
    errorCode: 'password_incorrect',
  });

export const passwordUnchanged = () =>
  new UnprocessableEntityException('The new password is the current one', {
    errorCode: 'password_unchanged',
  });

export const studentStatusConflict = () =>
  new ConflictException('Operation not allowed in the current student status', {
    errorCode: 'student_status_conflict',
  });

export const studentNotFound = () => new NotFoundException('Student not found');

export const planLimitExceeded = () =>
  new ConflictException('More active students than the plan allows', {
    errorCode: 'plan_limit_exceeded',
  });
