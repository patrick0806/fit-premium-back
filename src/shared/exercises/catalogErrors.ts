import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';

/** Each problem names the item, so the file can be fixed. */
export const catalogInvalid = (problems: string[]) =>
  new UnprocessableEntityException(
    {
      message: 'Invalid catalog file',
      details: problems.map((message) => ({ message })),
    },
    { errorCode: 'catalog_invalid' },
  );

export const catalogChanged = () =>
  new ConflictException('The catalog changed since the preview', {
    errorCode: 'catalog_changed',
  });
