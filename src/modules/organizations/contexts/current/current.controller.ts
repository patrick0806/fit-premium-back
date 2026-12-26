import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import { AcknowledgeStudentAddressService } from '../acknowledgeAddress/acknowledge.service';
import { currentOrganizationResponse } from './current.schema';
import { CurrentOrganizationService } from './current.service';

@ApiTags(API_TAGS.ORGANIZATION)
@Controller()
export class CurrentOrganizationController {
  constructor(
    private readonly service: CurrentOrganizationService,
    private readonly acknowledgeService: AcknowledgeStudentAddressService,
  ) {}

  @ApiOperation({
    summary: 'Own organization',
    description: 'The organization of the signed-in owner. There is no other to choose.',
  })
  @ApiResponse({ status: 200, standardSchema: currentOrganizationResponse })
  @ApiNotFoundResponse({ description: 'The organization no longer exists.' })
  @OrganizationRoute()
  @Get()
  current(@CurrentOrganizationId() organizationId: string) {
    return this.service.execute(organizationId);
  }

  @ApiOperation({
    summary: 'The new student address was sent again',
    description: 'Ends the notice. Repeating changes nothing.',
  })
  @ApiNoContentResponse()
  @OrganizationRoute()
  @HttpCode(204)
  @Post('student-address/acknowledge')
  acknowledge(@CurrentOrganizationId() organizationId: string) {
    return this.acknowledgeService.execute(organizationId);
  }
}
