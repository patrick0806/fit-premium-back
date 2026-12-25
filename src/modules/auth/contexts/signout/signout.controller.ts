import { Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Public, TokenService } from '@nestjs/authentication';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import {
  clearRefreshCookie,
  readRefreshCookie,
} from '@shared/utils/refreshCookie.util';

@ApiTags(API_TAGS.AUTH)
@Public()
@Controller()
export class SignoutController {
  constructor(private readonly tokenService: TokenService) {}

  @ApiOperation({
    summary: 'Logout',
    description:
      'Revokes the refresh token of this browser and clears its cookie. Idempotent: always 204.',
  })
  @ApiNoContentResponse()
  @Post('sign-out')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    const token = readRefreshCookie(request);
    if (token) {
      await this.tokenService.revoke(token);
    }
    clearRefreshCookie(reply);
  }
}
