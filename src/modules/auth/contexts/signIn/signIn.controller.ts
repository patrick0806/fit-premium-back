import { Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { Public, TokenService } from '@nestjs/authentication';
import { signInSchema, type SignInDto } from './signIn.schema';
import { SignInService } from './signIn.service';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { minutes, Throttle } from '@nestjs/throttler';
import { AccountThrottle } from '@shared/guards/accountThrottle';
import { setRefreshCookie } from '@shared/utils/refreshCookie.util';

@ApiTags(API_TAGS.AUTH)
@Public()
@Controller()
export class SignInController {
  constructor(
    private readonly service: SignInService,
    private readonly tokenService: TokenService,
  ) {}

  @Post('sign-in')
  @ApiOperation({
    summary: 'Login with email or phone',
    description:
      'Returns the access token in the body. The refresh token is set only in the HttpOnly cookie.',
  })
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: minutes(10) } })
  @AccountThrottle(5, minutes(10))
  async signIn(
    @Body({ schema: signInSchema }) body: SignInDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const user = await this.service.execute(body.login, body.password);
    const tokens = await this.tokenService.issue(user.id, { method: 'password' });
    setRefreshCookie(reply, tokens.refreshToken);
    return { accessToken: tokens.accessToken, expiresIn: tokens.expiresIn };
  }
}
