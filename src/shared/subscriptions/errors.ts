import {
  ConflictException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

export const subscriptionRequired = () =>
  new HttpException('Subscription required', HttpStatus.PAYMENT_REQUIRED, {
    errorCode: 'subscription_required',
  });

export const studentLimitReached = () =>
  new ConflictException('Active student limit reached', {
    errorCode: 'student_limit_reached',
  });

export const planLimitExceeded = () =>
  new ConflictException('More active students than the plan allows', {
    errorCode: 'plan_limit_exceeded',
  });
