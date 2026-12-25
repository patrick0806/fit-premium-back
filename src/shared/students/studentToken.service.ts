import { ConfigService } from '@nestjs/config';
import {
  AuthenticationStorage,
  MfaService,
  TokenService,
} from '@nestjs/authentication';
import { STUDENT_AUDIENCE, TOKEN_ISSUER } from './studentToken';

/**
 * Tokens of students: the lifetimes, rotation and reuse detection of the owner
 * ones, in the same storage. Built by a factory: as a class provider it would
 * inherit the injection metadata of `TokenService` and get the owner options.
 */
export class StudentTokenService extends TokenService {
  constructor(
    storage: AuthenticationStorage,
    mfa: MfaService,
    config: ConfigService,
  ) {
    super(
      storage,
      {
        accessToken: {
          key: config.getOrThrow<string>('JWT_SECRET'),
          issuer: TOKEN_ISSUER,
          audience: STUDENT_AUDIENCE,
          ttl: '15m',
        },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
      },
      undefined,
      mfa,
    );
  }
}
