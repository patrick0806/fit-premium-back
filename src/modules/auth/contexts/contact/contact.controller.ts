import { Body, Controller, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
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
  ) {}

  @ApiOperation({
    summary: 'Change own email and phone',
    description:
      'Asks the current password. A new email is unverified until confirmed.',
  })
  @ApiBearerAuth()
  @ApiResponse({ status: 200, standardSchema: updateContactResponse })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @ApiResponse({ status: 422, description: '`password_incorrect`.' })
  @ApiConflictResponse({ description: '`email_taken` or `phone_taken`.' })
  @Can.Anyone()
  @SessionThrottle(5, minutes(10))
  @Put('me/contact')
  async update(
    @CurrentUser() user: AuthUser,
    @Body({ schema: updateContactSchema }) body: UpdateContactDto,
  ) {
    const result = await this.service.execute(user.id, {
      email: body.email,
      phoneNumber: body.phoneNumber,
      currentPassword: body.currentPassword,
    });
    const me = this.meService.execute(result.user as AuthUser);
    return 'verificationEmailSent' in result
      ? { ...me, verificationEmailSent: result.verificationEmailSent }
      : me;
  }
}
