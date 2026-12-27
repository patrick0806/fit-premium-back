import { Controller, Get, Param, Post } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import {
  copiedTemplateResponse,
  readyTemplatesResponse,
} from './readyTemplates.schema';
import { ReadyTemplatesService } from './readyTemplates.service';

@ApiTags(API_TAGS.TRAINING)
@Controller('organization/ready-templates')
export class ReadyTemplatesController {
  constructor(private readonly service: ReadyTemplatesService) {}

  @ApiOperation({ summary: 'Templates offered by the product' })
  @ApiResponse({ status: 200, standardSchema: readyTemplatesResponse })
  @OrganizationRoute()
  @Get()
  list(@CurrentOrganizationId() organizationId: string) {
    return this.service.list(organizationId);
  }

  @ApiOperation({ summary: 'Copy one to the templates of the organization' })
  @ApiResponse({ status: 201, standardSchema: copiedTemplateResponse })
  @ApiNotFoundResponse({
    description: '`template_not_found` or `exercise_not_found`.',
  })
  @OrganizationRoute()
  @Post(':key')
  copy(
    @CurrentOrganizationId() organizationId: string,
    @Param('key') key: string,
  ) {
    return this.service.copy(organizationId, key);
  }
}
