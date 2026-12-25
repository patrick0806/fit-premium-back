import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { PasswordResetService, Public } from '@nestjs/authentication';
import {
  type ResetPasswordDto,
  resetPasswordSchema,
} from './passwordReset.schema';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { minutes, Throttle } from '@nestjs/throttler';
import { resetWithoutVerifyingEmail } from '@shared/providers/passwordResetScope';

@ApiTags(API_TAGS.AUTH)
@Public()
@Controller()
export class PasswordResetController {
  constructor(private readonly passwordResetService: PasswordResetService) {}

  @ApiOperation({
    summary: 'Reset password with reset token',
    description:
      'Sets the new password and ends every session. The person must sign in again.',
  })
  @Post('password/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 3, ttl: minutes(15) } })
  async reset(@Body({ schema: resetPasswordSchema }) body: ResetPasswordDto) {
    const result = await resetWithoutVerifyingEmail(() =>
      this.passwordResetService.reset(body.token, body.password),
    );
    if (!result) {
      throw new BadRequestException('Invalid or expired link');
    }
  }
}
