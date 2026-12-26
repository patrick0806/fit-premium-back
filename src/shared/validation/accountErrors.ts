import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';

/** Conflicts over the values an owner signs in with. */
export const emailTaken = () =>
  new ConflictException('Email already registered', {
    errorCode: 'email_taken',
  });

export const phoneTaken = () =>
  new ConflictException('Phone already registered', {
    errorCode: 'phone_taken',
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
