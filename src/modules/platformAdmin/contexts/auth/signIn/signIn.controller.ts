import { Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import type { FastifyReply } from 'fastify';
import { API_TAGS } from '@shared/constants';
import { AccountThrottle } from '@shared/guards/accountThrottle';
import { adminRefreshCookie } from '@shared/utils/refreshCookie.util';
import { adminSignInSchema, type AdminSignInDto } from './signIn.schema';
import { AdminSignInService } from './signIn.service';

@ApiTags(API_TAGS.ADMIN)
@Public()
@Controller('auth')
export class AdminSignInController {
  constructor(private readonly service: AdminSignInService) {}

  @ApiOperation({
    summary: 'Administrator sign-in',
    description:
      'With the authenticator set up it asks its `code` or a `recoveryCode` (401 `mfa_required`). Without one, answers `setupRequired` and an access that only sets it up.',
  })
  @Post('sign-in')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: minutes(10) } })
  // Two calls make one sign-in: password, then password and code.
  @AccountThrottle(10, minutes(10))
  async signIn(
    @Body({ schema: adminSignInSchema }) body: AdminSignInDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.service.execute(body);
    if (result.setupRequired) {
      return result;
    }
    const { refreshToken, ...access } = result;
    adminRefreshCookie.set(reply, refreshToken);
    return access;
  }
}
