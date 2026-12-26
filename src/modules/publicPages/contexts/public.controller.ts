import {
  Controller,
  Get,
  Param,
  Req,
  Res,
  type StreamableFile,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { InjectDisk, serveFile, type StorageDisk } from '@nestjs/storage';
import {
  ApiNotFoundResponse,
  ApiOperation,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { brandIdentitySchema } from '@shared/brand/brandIdentity';
import { API_TAGS } from '@shared/constants';
import { PublicImageService } from './image/image.service';
import { publicPageResponse } from './page/page.schema';
import { PublicPageService } from './page/page.service';
import { publicPlansResponse } from './plans/plans.schema';
import { PublicPlansService } from './plans/plans.service';
import { PublicStudentAccessService } from './studentAccess/studentAccess.service';

/** Every visit arrives with the address of the web server: a higher limit. */
const LIMIT = { default: { limit: 600, ttl: minutes(1) } };

@ApiTags(API_TAGS.PUBLIC)
@Public()
@Throttle(LIMIT)
@Controller()
export class PublicController {
  constructor(
    private readonly pageService: PublicPageService,
    private readonly imageService: PublicImageService,
    private readonly studentAccessService: PublicStudentAccessService,
    private readonly plansService: PublicPlansService,
    @InjectDisk('files') private readonly disk: StorageDisk,
  ) {}

  @ApiOperation({ summary: 'Catalog of the plans' })
  @ApiResponse({ status: 200, standardSchema: publicPlansResponse })
  @Get('plans')
  plans() {
    return this.plansService.execute();
  }

  @ApiOperation({ summary: 'Published page' })
  @ApiResponse({ status: 200, standardSchema: publicPageResponse })
  @ApiNotFoundResponse({ description: 'Unknown, unpublished or blocked.' })
  @Get('pages/:slug')
  page(@Param('slug') slug: string) {
    return this.pageService.execute(slug);
  }

  @ApiOperation({ summary: 'Brand of a student access address' })
  @ApiResponse({ status: 200, standardSchema: brandIdentitySchema })
  @ApiNotFoundResponse({ description: 'Unknown or blocked.' })
  @Get('student-access/:slug')
  studentAccess(@Param('slug') slug: string) {
    return this.studentAccessService.execute(slug);
  }

  @ApiOperation({ summary: 'Image of a brand or page' })
  @ApiProduces('image/webp')
  @ApiNotFoundResponse({
    description: 'Unknown image or blocked organization.',
  })
  @Get('images/:id')
  async image(
    @Param('id') id: string,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) res: FastifyReply,
  ): Promise<StreamableFile | undefined> {
    const key = await this.imageService.execute(id);
    // The frontend is another origin, and the default policy would hide it.
    res.header('cross-origin-resource-policy', 'cross-origin');
    return serveFile(this.disk, key, {
      req,
      res,
      disposition: 'inline',
      cacheControl: 'public, max-age=3600',
    });
  }
}
