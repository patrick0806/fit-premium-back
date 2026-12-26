import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { AdminRoute } from '@shared/decorators/adminRoute.decorator';
import type { AuthUser } from '@shared/interfaces/authUser.interface';

@ApiTags(API_TAGS.ADMIN)
@Controller('auth')
export class AdminMeController {
  @ApiOperation({ summary: 'Signed-in administrator' })
  @AdminRoute()
  @Get('me')
  me(@CurrentUser() { id, name, email }: AuthUser) {
    return { id, name, email };
  }
}
