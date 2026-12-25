import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import {
  templateSchema,
  updateTemplateSchema,
  type PlanContentDto,
  type UpdateTemplateDto,
} from '@shared/training/content.schema';
import { planView } from '../planView';
import { CreateTemplateService } from './create/create.service';
import { DeleteTemplateService } from './delete/delete.service';
import { GetTemplateService } from './get/get.service';
import {
  listTemplatesResponse,
  listTemplatesSchema,
  type ListTemplatesDto,
} from './list/list.schema';
import { ListTemplatesService } from './list/list.service';
import { UpdateTemplateService } from './update/update.service';

const detail = (status = 200) =>
  ApiResponse({ status, standardSchema: planView });
const id = () => Param('id', ParseUUIDPipe);

@ApiTags(API_TAGS.TRAINING)
@ApiNotFoundResponse({
  description: '`template_not_found` or `exercise_not_found`.',
})
@Controller('organization/training-templates')
export class TemplatesController {
  constructor(
    private readonly listService: ListTemplatesService,
    private readonly getService: GetTemplateService,
    private readonly createService: CreateTemplateService,
    private readonly updateService: UpdateTemplateService,
    private readonly deleteService: DeleteTemplateService,
  ) {}

  @ApiOperation({ summary: 'Templates of the organization, by name' })
  @ApiResponse({ status: 200, standardSchema: listTemplatesResponse })
  @OrganizationRoute()
  @Get()
  list(
    @CurrentOrganizationId() organizationId: string,
    @Query({ schema: listTemplatesSchema }) query: ListTemplatesDto,
  ) {
    return this.listService.execute(organizationId, query);
  }

  @ApiOperation({ summary: 'Create a template' })
  @detail(201)
  @OrganizationRoute()
  @Post()
  async create(
    @CurrentOrganizationId() organizationId: string,
    @Body({ schema: templateSchema }) body: PlanContentDto,
  ) {
    const created = await this.createService.execute(organizationId, body);
    return this.getService.execute(organizationId, created.id);
  }

  @ApiOperation({ summary: 'One template' })
  @detail()
  @OrganizationRoute()
  @Get(':id')
  get(
    @CurrentOrganizationId() organizationId: string,
    @id() templateId: string,
  ) {
    return this.getService.execute(organizationId, templateId);
  }

  @ApiOperation({ summary: 'Replace the content of a template' })
  @detail()
  @ApiConflictResponse({ description: '`plan_changed`.' })
  @OrganizationRoute()
  @Put(':id')
  async update(
    @CurrentOrganizationId() organizationId: string,
    @id() templateId: string,
    @Body({ schema: updateTemplateSchema }) body: UpdateTemplateDto,
  ) {
    await this.updateService.execute(organizationId, templateId, body);
    return this.getService.execute(organizationId, templateId);
  }

  @ApiOperation({ summary: 'Delete a template; plans are not reached' })
  @ApiNoContentResponse()
  @OrganizationRoute()
  @Delete(':id')
  @HttpCode(204)
  delete(
    @CurrentOrganizationId() organizationId: string,
    @id() templateId: string,
  ) {
    return this.deleteService.execute(organizationId, templateId);
  }
}
