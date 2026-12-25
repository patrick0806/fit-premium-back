import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticationStorage, MfaService } from '@nestjs/authentication';
import { StudentPolicy } from '@shared/polices/student.policy';
import {
  OrganizationsRepository,
  StudentsRepository,
  SubscriptionsRepository,
} from '@shared/repository';
import { StudentAccessService } from './studentAccess.service';
import { StudentAuthProvider } from './studentAuth.provider';
import { StudentTokenService } from './studentToken.service';

/**
 * Identity of students. Global, and the only place the provider is created: it
 * registers itself and every module with student routes uses it.
 */
@Global()
@Module({
  providers: [
    OrganizationsRepository,
    StudentsRepository,
    SubscriptionsRepository,
    StudentAccessService,
    StudentAuthProvider,
    {
      provide: StudentTokenService,
      inject: [AuthenticationStorage, MfaService, ConfigService],
      useFactory: (
        storage: AuthenticationStorage,
        mfa: MfaService,
        config: ConfigService,
      ) => new StudentTokenService(storage, mfa, config),
    },
    StudentPolicy,
  ],
  exports: [StudentAccessService, StudentTokenService],
})
export class StudentIdentityModule {}
