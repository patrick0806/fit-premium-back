import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { PasswordResetService, Public } from '@nestjs/authentication';
import { type EmailDto, passwordForgotSchema } from './passwordForgot.schema';
import { ApiAcceptedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { minutes, Throttle } from '@nestjs/throttler';
import { AccountThrottle } from '@shared/guards/accountThrottle';

@ApiTags(API_TAGS.AUTH)
@Public()
@Controller()
export class PasswordForgotController {
  constructor(private readonly passwordResetService: PasswordResetService) {}

  @ApiOperation({
    summary: 'Forgot password',
    description: 'User forgot passwor and asks for reset password',
  })
  @ApiAcceptedResponse()
  @Post('password/forgot')
  @HttpCode(202)
  @Throttle({ default: { limit: 10, ttl: minutes(15) } })
  @AccountThrottle(3, minutes(15))
  forgot(@Body({ schema: passwordForgotSchema }) body: EmailDto) {
    this.passwordResetService.request(body.email);
  }
}
