import {
  Controller,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Public, RefreshTokenError } from '@nestjs/authentication';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { API_TAGS } from '@shared/constants';
import { adminRefreshCookie } from '@shared/utils/refreshCookie.util';
import { AdminRefreshService } from './refresh.service';

@ApiTags(API_TAGS.ADMIN)
@Public()
@Controller('auth')
export class AdminRefreshController {
  constructor(private readonly service: AdminRefreshService) {}

  @ApiOperation({ summary: 'Renew administrator access' })
  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 60, ttl: minutes(1) } })
  async refresh(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const token = adminRefreshCookie.read(request);
    if (!token) {
      adminRefreshCookie.clear(reply);
      throw new UnauthorizedException('Session expired');
    }
    try {
      const pair = await this.service.execute(token);
      adminRefreshCookie.set(reply, pair.refreshToken);
      return { accessToken: pair.accessToken, expiresIn: pair.expiresIn };
    } catch (error) {
      if (error instanceof RefreshTokenError) {
        adminRefreshCookie.clear(reply);
        throw new UnauthorizedException('Session expired');
      }
      throw error;
    }
  }
}
