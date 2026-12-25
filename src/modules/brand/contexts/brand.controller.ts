import { Body, Controller, Get, HttpCode, Post, Put } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import { CurrentBrandService } from './current/current.service';
import { pageViewResponse } from './pageView';
import { PublishPageService } from './publish/publish.service';
import { saveBrandSchema, type SaveBrandDto } from './save/save.schema';
import { SaveBrandService } from './save/save.service';
import { setSlugSchema, type SetSlugDto } from './slug/slug.schema';
import { SetSlugService } from './slug/slug.service';

const view = () =>
  ApiResponse({ status: 200, standardSchema: pageViewResponse });

@ApiTags(API_TAGS.BRAND)
@Controller()
export class BrandController {
  constructor(
    private readonly currentService: CurrentBrandService,
    private readonly saveService: SaveBrandService,
    private readonly slugService: SetSlugService,
    private readonly publishService: PublishPageService,
  ) {}

  @ApiOperation({ summary: 'Own brand and page' })
  @view()
  @OrganizationRoute()
  @Get()
  current(@CurrentOrganizationId() organizationId: string) {
    return this.currentService.execute(organizationId);
  }

  @ApiOperation({
    summary: 'Save brand, template and content',
    description: 'Replaces everything. A published page changes right away.',
  })
  @view()
  @ApiConflictResponse({
    description:
      '`page_requirements_missing`: a published page cannot lose a required field.',
  })
  @OrganizationRoute()
  @Put()
  save(
    @CurrentOrganizationId() organizationId: string,
    @Body({ schema: saveBrandSchema }) body: SaveBrandDto,
  ) {
    return this.saveService.execute(organizationId, body);
  }

  @ApiOperation({ summary: 'Choose or change the page address' })
  @view()
  @ApiConflictResponse({
    description: '`slug_taken`: in use by another organization.',
  })
  @OrganizationRoute()
  @Put('slug')
  slug(
    @CurrentOrganizationId() organizationId: string,
    @Body({ schema: setSlugSchema }) body: SetSlugDto,
  ) {
    return this.slugService.execute(organizationId, body.slug);
  }

  @ApiOperation({
    summary: 'Publish the page',
    description: 'Repeating changes nothing.',
  })
  @view()
  @ApiConflictResponse({
    description: '`page_requirements_missing`, with the fields.',
  })
  @OrganizationRoute()
  @HttpCode(200)
  @Post('publish')
  publish(@CurrentOrganizationId() organizationId: string) {
    return this.publishService.execute(organizationId, true);
  }

  @ApiOperation({
    summary: 'Take the page off the air',
    description: 'Keeps content and address.',
  })
  @view()
  @OrganizationRoute()
  @HttpCode(200)
  @Post('unpublish')
  unpublish(@CurrentOrganizationId() organizationId: string) {
    return this.publishService.execute(organizationId, false);
  }
}
