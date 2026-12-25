import {
  Controller,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Public, RefreshTokenError } from '@nestjs/authentication';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import { API_TAGS } from '@shared/constants';
import {
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
} from '@shared/utils/refreshCookie.util';
import { RefreshService } from './refresh.service';

@ApiTags(API_TAGS.AUTH)
@Public()
@Controller()
export class RefreshController {
  constructor(private readonly service: RefreshService) {}

  @ApiOperation({
    summary: 'Renew access',
    description:
      'Exchanges the refresh cookie for a new access token and rotates the cookie. Reuse of a spent token ends the session.',
  })
  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 60, ttl: minutes(1) } })
  async refresh(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const token = readRefreshCookie(request);
    if (!token) {
      clearRefreshCookie(reply);
      throw new UnauthorizedException('Session expired');
    }

    try {
      const pair = await this.service.execute(token);
      setRefreshCookie(reply, pair.refreshToken);
      return { accessToken: pair.accessToken, expiresIn: pair.expiresIn };
    } catch (error) {
      if (error instanceof RefreshTokenError) {
        clearRefreshCookie(reply);
        throw new UnauthorizedException('Session expired');
      }
      throw error;
    }
  }
}
