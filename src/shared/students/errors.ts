import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';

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

export const studentStatusConflict = () =>
  new ConflictException('Operation not allowed in the current student status', {
    errorCode: 'student_status_conflict',
  });

export const studentNotFound = () => new NotFoundException('Student not found');

export const contactRequired = () =>
  new BadRequestException('Email and phone are required', {
    errorCode: 'contact_required',
  });

export const anamnesisNotRequested = () =>
  new ConflictException('No anamnesis waiting', {
    errorCode: 'anamnesis_not_requested',
  });
