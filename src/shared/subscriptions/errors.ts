import {
  ConflictException,
  HttpException,
  HttpStatus,
  NotFoundException,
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

export const studentStatusConflict = () =>
  new ConflictException('Operation not allowed in the current student status', {
    errorCode: 'student_status_conflict',
  });

export const studentNotFound = () => new NotFoundException('Student not found');

export const planLimitExceeded = () =>
  new ConflictException('More active students than the plan allows', {
    errorCode: 'plan_limit_exceeded',
  });
