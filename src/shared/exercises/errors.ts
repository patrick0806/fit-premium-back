import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';

export const exerciseNotFound = () =>
  new NotFoundException('Exercise not found');

export const exerciseReadOnly = () =>
  new ForbiddenException('Catalog exercises cannot be changed', {
    errorCode: 'exercise_read_only',
  });

export const exerciseNotGlobal = () =>
  new ConflictException('Only catalog exercises can be copied', {
    errorCode: 'exercise_not_global',
  });

export const mediaNotFound = () =>
  new BadRequestException('Media not found', { errorCode: 'media_not_found' });

export const mediaStorageFull = () =>
  new ConflictException('Storage limit reached', {
    errorCode: 'media_storage_full',
  });

export const mediaTooLarge = () =>
  new HttpException('File is too large', HttpStatus.PAYLOAD_TOO_LARGE, {
    errorCode: 'media_too_large',
  });

export const mediaTypeUnsupported = () =>
  new HttpException(
    'Unsupported or invalid file',
    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    { errorCode: 'media_type_unsupported' },
  );

export const mediaNotUploaded = () =>
  new ConflictException('The file was not uploaded', {
    errorCode: 'media_not_uploaded',
  });
