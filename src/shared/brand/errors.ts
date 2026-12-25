import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import type { Requirement } from './pageRules';

export const slugTaken = () =>
  new ConflictException('Address already in use', { errorCode: 'slug_taken' });

/** `details` follows the shape of the validation errors, so clients read one format. */
export const pageRequirementsMissing = (missing: Requirement[]) =>
  new HttpException(
    {
      message: 'Required fields are missing',
      details: [
        {
          message: 'Missing requirements',
          additionalProperties: missing.map((name) => ({ name })),
        },
      ],
    },
    HttpStatus.CONFLICT,
    { errorCode: 'page_requirements_missing' },
  );

export const imageNotFound = () =>
  new BadRequestException('Image not found', { errorCode: 'image_not_found' });

export const imageLimitReached = () =>
  new ConflictException('Image limit reached', {
    errorCode: 'image_limit_reached',
  });

export const imageTypeUnsupported = () =>
  new HttpException(
    'Only valid PNG, JPG or WebP images are accepted',
    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    { errorCode: 'image_type_unsupported' },
  );

export const imageTooLarge = () =>
  new HttpException('Image is too large', HttpStatus.PAYLOAD_TOO_LARGE, {
    errorCode: 'image_too_large',
  });

/** One answer for unknown, unpublished and blocked: the reason is not told. */
export const pageNotFound = () => new NotFoundException('Page not found');
