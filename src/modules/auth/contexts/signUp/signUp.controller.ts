import { Body, Controller, HttpCode, Logger, Post, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import {
  EmailVerificationService,
  Public,
  TokenService,
} from '@nestjs/authentication';
import { SignUpService } from './signUp.service';
import { signUpSchema, type SignUpDto } from './signUp.schema';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { minutes, Throttle } from '@nestjs/throttler';
import { setRefreshCookie } from '@shared/utils/refreshCookie.util';

@ApiTags(API_TAGS.AUTH)
@Public()
@Controller()
export class SignUpController {
  private readonly logger = new Logger(SignUpController.name);

  constructor(
    private readonly service: SignUpService,
    private readonly tokenService: TokenService,
    private readonly emailVerificationService: EmailVerificationService,
  ) {}

  @ApiOperation({
    summary: 'Create account',
    description:
      'Creates the organization, its owner, a 14-day trial and the legal records. Signs the person in.',
  })
  @Throttle({ default: { limit: 10, ttl: minutes(10) } })
  @Post('sign-up')
  async signUp(
    @Body({ schema: signUpSchema }) body: SignUpDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { user } = await this.service.execute({
      name: body.name,
      organizationName: body.organizationName,
      email: body.email,
      password: body.password,
      phoneNumber: body.phoneNumber,
      cref: body.cref,
      cnpj: body.cnpj,
      termsVersion: body.termsVersion,
      privacyVersion: body.privacyVersion,
    });

    let verificationEmailSent = true;
    try {
      await this.emailVerificationService.send(user);
    } catch {
      // The account already exists: the person can ask for the link again.
      verificationEmailSent = false;
      this.logger.warn('Verification email could not be sent after sign-up');
    }

    const tokens = await this.tokenService.issue(user.id, { method: 'password' });
    setRefreshCookie(reply, tokens.refreshToken);
    return {
      accessToken: tokens.accessToken,
      expiresIn: tokens.expiresIn,
      verificationEmailSent,
    };
  }
}
