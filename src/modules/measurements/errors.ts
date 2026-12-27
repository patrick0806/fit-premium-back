import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

export const measurementNotFound = () =>
  new NotFoundException('Measurement not found', {
    errorCode: 'measurement_not_found',
  });

export const consentMissing = () =>
  new ConflictException('The student has not consented', {
    errorCode: 'health_consent_missing',
  });

export const measurementOfCoach = () =>
  new ForbiddenException('Recorded by the coach', {
    errorCode: 'measurement_of_coach',
  });
