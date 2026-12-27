import { StudentStatus } from '@config/database/schema';

/** Who has an account to enter. What each one reaches is a policy. */
export const signsIn = (status: StudentStatus | undefined) =>
  status === StudentStatus.ACTIVE || status === StudentStatus.ANAMNESIS_ONLY;
