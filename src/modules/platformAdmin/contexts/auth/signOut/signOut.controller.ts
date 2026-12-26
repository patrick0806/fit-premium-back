import { Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { Public, TokenService } from '@nestjs/authentication';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { API_TAGS } from '@shared/constants';
import { adminRefreshCookie } from '@shared/utils/refreshCookie.util';

@ApiTags(API_TAGS.ADMIN)
@Public()
@Controller('auth')
export class AdminSignOutController {
  constructor(private readonly tokenService: TokenService) {}

  @ApiOperation({ summary: 'Administrator logout', description: 'Idempotent.' })
  @ApiNoContentResponse()
  @Post('sign-out')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    const token = adminRefreshCookie.read(request);
    if (token) {
      await this.tokenService.revoke(token);
    }
    adminRefreshCookie.clear(reply);
  }
}
