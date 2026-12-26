import { Body, Controller, Put, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { CurrentUser, TokenService } from '@nestjs/authentication';
import { OwnerAccountRoute } from '@shared/decorators/ownerAccountRoute.decorator';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { minutes } from '@nestjs/throttler';
import { API_TAGS } from '@shared/constants';
import { SessionThrottle } from '@shared/guards/accountThrottle';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import { setRefreshCookie } from '@shared/utils/refreshCookie.util';
import { MeService } from '../me/me.service';
import {
  updateContactResponse,
  updateContactSchema,
  type UpdateContactDto,
} from './contact.schema';
import { UpdateContactService } from './contact.service';

@ApiTags(API_TAGS.AUTH)
@Controller()
export class ContactController {
  constructor(
    private readonly service: UpdateContactService,
    private readonly meService: MeService,
    private readonly tokenService: TokenService,
  ) {}

  @ApiOperation({
    summary: 'Change own email and phone',
    description:
      'Asks the current password. A new email is unverified until confirmed. A change ends the other sessions and returns a new access token for this one.',
  })
  @ApiBearerAuth()
  @ApiResponse({ status: 200, standardSchema: updateContactResponse })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @ApiResponse({ status: 422, description: '`password_incorrect`.' })
  @ApiConflictResponse({ description: '`email_taken` or `phone_taken`.' })
  @OwnerAccountRoute()
  @SessionThrottle(5, minutes(10))
  @Put('me/contact')
  async update(
    @CurrentUser() user: AuthUser,
    @Body({ schema: updateContactSchema }) body: UpdateContactDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.service.execute(user.id, {
      email: body.email,
      phoneNumber: body.phoneNumber,
      currentPassword: body.currentPassword,
    });
    const me = await this.meService.execute(result.user as AuthUser);
    let session: { accessToken: string; expiresIn: number } | undefined;
    if (result.changed) {
      const tokens = await this.tokenService.issue(user.id, {
        method: 'password',
      });
      setRefreshCookie(reply, tokens.refreshToken);
      session = {
        accessToken: tokens.accessToken,
        expiresIn: tokens.expiresIn,
      };
    }
    return {
      ...me,
      ...session,
      ...('verificationEmailSent' in result && {
        verificationEmailSent: result.verificationEmailSent,
      }),
    };
  }
}
