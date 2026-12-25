import { ConflictException } from '@nestjs/common';

/** Conflicts over the values an owner signs in with. */
export const emailTaken = () =>
  new ConflictException('Email already registered', {
    errorCode: 'email_taken',
  });

export const phoneTaken = () =>
  new ConflictException('Phone already registered', {
    errorCode: 'phone_taken',
  });
