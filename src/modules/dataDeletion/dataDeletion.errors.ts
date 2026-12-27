import { UnprocessableEntityException } from '@nestjs/common';

export const organizationNameMismatch = () =>
  new UnprocessableEntityException('The organization name does not match', {
    errorCode: 'organization_name_mismatch',
  });
