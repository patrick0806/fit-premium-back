import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { OwnerAccountRoute } from '@shared/decorators/ownerAccountRoute.decorator';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import { meResponse } from './me.schema';
import { MeService } from './me.service';

@ApiTags(API_TAGS.AUTH)
@Controller()
export class MeController {
  constructor(private readonly service: MeService) {}

  @ApiOperation({
    summary: 'Own account',
    description: 'Identity of the signed-in account. Answers before the email is verified.',
  })
  @ApiBearerAuth()
  @ApiResponse({ status: 200, standardSchema: meResponse })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @OwnerAccountRoute()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.service.execute(user);
  }
}
