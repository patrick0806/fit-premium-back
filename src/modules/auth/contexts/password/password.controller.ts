import { Body, Controller, Put, Res } from '@nestjs/common';
import { CurrentUser, TokenService } from '@nestjs/authentication';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { minutes } from '@nestjs/throttler';
import type { FastifyReply } from 'fastify';
import { API_TAGS } from '@shared/constants';
import { OwnerAccountRoute } from '@shared/decorators/ownerAccountRoute.decorator';
import { SessionThrottle } from '@shared/guards/accountThrottle';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import { setRefreshCookie } from '@shared/utils/refreshCookie.util';
import {
  changePasswordSchema,
  newSessionResponse,
  type ChangePasswordDto,
} from '@shared/validation/password.schema';
import { ChangePasswordService } from './password.service';

@ApiTags(API_TAGS.AUTH)
@Controller()
export class PasswordController {
  constructor(
    private readonly service: ChangePasswordService,
    private readonly tokenService: TokenService,
  ) {}

  @ApiOperation({
    summary: 'Change own password',
    description:
      'Ends the other sessions and reset links, and returns a new access token for this one.',
  })
  @ApiBearerAuth()
  @ApiResponse({ status: 200, standardSchema: newSessionResponse })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @ApiResponse({
    status: 422,
    description: '`password_incorrect` or `password_unchanged`.',
  })
  @OwnerAccountRoute()
  @SessionThrottle(5, minutes(10))
  @Put('me/password')
  async change(
    @CurrentUser() user: AuthUser,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.service.execute(user.id, body);
    const tokens = await this.tokenService.issue(user.id, {
      method: 'password',
    });
    setRefreshCookie(reply, tokens.refreshToken);
    return { accessToken: tokens.accessToken, expiresIn: tokens.expiresIn };
  }
}
