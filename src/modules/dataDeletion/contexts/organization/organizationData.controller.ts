import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { minutes } from '@nestjs/throttler';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import { SessionThrottle } from '@shared/guards/accountThrottle';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import {
  dataExportResponse,
  deletionPreviewResponse,
  deletionStatusResponse,
  passwordConfirmationSchema,
  scheduleDeletionSchema,
  type PasswordConfirmationDto,
  type ScheduleDeletionDto,
} from '../../dataDeletion.schema';
import { OrganizationDeletionRequestService } from './organizationDeletionRequest.service';

const status = () =>
  ApiResponse({ status: 200, standardSchema: deletionStatusResponse });
/** A blocked organization keeps the right to leave with its data. */
const OwnData = () => OrganizationRoute({ allowBlocked: true });

@ApiTags(API_TAGS.ORGANIZATION)
@Controller('organization/data')
export class OrganizationDataController {
  constructor(private readonly service: OrganizationDeletionRequestService) {}

  @ApiOperation({ summary: 'Whether the deletion is scheduled' })
  @status()
  @OwnData()
  @Get('deletion')
  current(@CurrentOrganizationId() organizationId: string) {
    return this.service.status(organizationId);
  }

  @ApiOperation({ summary: 'What the deletion would erase' })
  @ApiResponse({ status: 200, standardSchema: deletionPreviewResponse })
  @OwnData()
  @Get('deletion/preview')
  preview(@CurrentOrganizationId() organizationId: string) {
    return this.service.preview(organizationId);
  }

  @ApiOperation({
    summary: 'Ask the deletion of the organization',
    description: 'Erased 7 days later. Repeating keeps the first date.',
  })
  @status()
  @ApiResponse({
    status: 422,
    description: '`password_incorrect` or `organization_name_mismatch`.',
  })
  @OwnData()
  @SessionThrottle(5, minutes(10))
  @HttpCode(200)
  @Post('deletion')
  schedule(
    @CurrentOrganizationId() organizationId: string,
    @CurrentUser() user: AuthUser,
    @Body({ schema: scheduleDeletionSchema }) body: ScheduleDeletionDto,
  ) {
    return this.service.schedule(organizationId, user.id, body);
  }

  @ApiOperation({ summary: 'Cancel the scheduled deletion' })
  @status()
  @OwnData()
  @Delete('deletion')
  cancel(@CurrentOrganizationId() organizationId: string) {
    return this.service.cancel(organizationId);
  }

  @ApiOperation({ summary: 'Download the data of the organization' })
  @ApiResponse({ status: 200, standardSchema: dataExportResponse })
  @ApiResponse({ status: 422, description: '`password_incorrect`.' })
  @OwnData()
  @SessionThrottle(5, minutes(10))
  @HttpCode(200)
  @Post('export')
  export(
    @CurrentOrganizationId() organizationId: string,
    @CurrentUser() user: AuthUser,
    @Body({ schema: passwordConfirmationSchema }) body: PasswordConfirmationDto,
  ) {
    return this.service.export(organizationId, user.id, body.currentPassword);
  }
}
