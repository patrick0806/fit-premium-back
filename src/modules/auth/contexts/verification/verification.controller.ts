import { ConflictException, Controller, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, EmailVerificationService } from '@nestjs/authentication';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import { API_TAGS } from '@shared/constants';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';

@ApiTags(API_TAGS.AUTH)
@Controller()
export class EmailVerificationController {
  constructor(
    private readonly emailVerificationService: EmailVerificationService,
  ) {}

  @ApiOperation({
    summary: 'Resend verification',
    description:
      'Sends a new verification link to the address of the signed-in account.',
  })
  @ApiResponse({ status: 202 })
  @Can.Anyone()
  @Post('mail/verification')
  @HttpCode(202)
  @Throttle({ default: { limit: 3, ttl: minutes(10) } })
  async resend(@CurrentUser() user: AuthUser) {
    if (user.emailVerified) {
      throw new ConflictException('Email address already verified');
    }
    await this.emailVerificationService.send(user);
  }
}
