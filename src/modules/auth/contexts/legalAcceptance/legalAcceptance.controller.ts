import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { OwnerAccountRoute } from '@shared/decorators/ownerAccountRoute.decorator';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import {
  acceptDocumentsSchema,
  type AcceptDocumentsDto,
} from '@shared/legal/legal.schema';
import { LegalAcceptanceService } from '@shared/legal/legalAcceptance.service';

@ApiTags(API_TAGS.AUTH)
@Controller()
export class LegalAcceptanceController {
  constructor(private readonly service: LegalAcceptanceService) {}

  @ApiOperation({
    summary: 'Accept the current legal documents',
    description:
      'For the own account. Answers before the email is verified and with the organization blocked. Accepting again changes nothing.',
  })
  @ApiBearerAuth()
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: '`legal_outdated`.' })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @OwnerAccountRoute()
  @HttpCode(204)
  @Post('me/legal-acceptances')
  accept(
    @CurrentUser() user: AuthUser,
    @Body({ schema: acceptDocumentsSchema }) body: AcceptDocumentsDto,
  ) {
    return this.service.accept({ userId: user.id }, body.documents);
  }
}
