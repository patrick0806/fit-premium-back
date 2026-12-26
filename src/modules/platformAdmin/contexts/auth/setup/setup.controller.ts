import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import { API_TAGS } from '@shared/constants';
import { AdminSetupRoute } from '@shared/decorators/adminRoute.decorator';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import {
  confirmAuthenticatorSchema,
  type ConfirmAuthenticatorDto,
} from './setup.schema';
import { AdminSetupService } from './setup.service';

@ApiTags(API_TAGS.ADMIN)
@Controller('auth/mfa')
export class AdminSetupController {
  constructor(private readonly service: AdminSetupService) {}

  @ApiOperation({ summary: 'Start the authenticator setup' })
  @AdminSetupRoute()
  @Post('enroll')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: minutes(10) } })
  enroll(@CurrentUser() admin: AuthUser) {
    return this.service.enroll(admin);
  }

  @ApiOperation({
    summary: 'Confirm the authenticator and choose a password',
    description: 'Answers the recovery codes once. Then sign in again.',
  })
  @AdminSetupRoute()
  @Post('confirm')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: minutes(10) } })
  confirm(
    @CurrentUser() admin: AuthUser,
    @Body({ schema: confirmAuthenticatorSchema }) body: ConfirmAuthenticatorDto,
  ) {
    return this.service.confirm(admin, body);
  }
}
