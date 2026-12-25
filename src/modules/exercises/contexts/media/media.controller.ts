import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-fastify/multipart';
import {
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiResponse,
  ApiTags,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import { MAX_IMAGE_BYTES } from '@shared/media/imageProcessor';
import { CompleteUploadService } from './complete/complete.service';
import { UploadExerciseImageService } from './image/image.service';
import {
  createUploadResponse,
  createUploadSchema,
  type CreateUploadDto,
} from './upload/upload.schema';
import { CreateUploadService } from './upload/upload.service';
import { MediaUrlService } from './url/url.service';

const UPLOADS = { default: { limit: 30, ttl: minutes(1) } };

@ApiTags(API_TAGS.EXERCISES)
@Controller('media')
export class ExerciseMediaController {
  constructor(
    private readonly imageService: UploadExerciseImageService,
    private readonly uploadService: CreateUploadService,
    private readonly completeService: CompleteUploadService,
    private readonly urlService: MediaUrlService,
  ) {}

  @ApiOperation({
    summary: 'Upload an exercise image',
    description:
      'PNG, JPG or WebP up to 10 MB. Stored as WebP without metadata.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiConflictResponse({ description: '`media_storage_full`.' })
  @ApiPayloadTooLargeResponse({ description: '`media_too_large`.' })
  @ApiUnsupportedMediaTypeResponse({ description: '`media_type_unsupported`.' })
  @OrganizationRoute()
  @Throttle(UPLOADS)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
    }),
  )
  @Post('images')
  image(
    @CurrentOrganizationId() organizationId: string,
    @UploadedFile() file?: { buffer: Buffer },
  ) {
    if (!file) {
      throw new BadRequestException('Send the image in the `file` field');
    }
    return this.imageService.execute(organizationId, file.buffer);
  }

  @ApiOperation({
    summary: 'Authorize the upload of a video or GIF',
    description:
      'MP4 up to 50 MB or GIF up to 10 MB. Send the file with `PUT` to the address, within 15 minutes, then complete.',
  })
  @ApiResponse({ status: 201, standardSchema: createUploadResponse })
  @ApiConflictResponse({ description: '`media_storage_full`.' })
  @ApiPayloadTooLargeResponse({ description: '`media_too_large`.' })
  @ApiUnsupportedMediaTypeResponse({ description: '`media_type_unsupported`.' })
  @OrganizationRoute()
  @Throttle(UPLOADS)
  @Post('uploads')
  @Header('cache-control', 'no-store')
  upload(
    @CurrentOrganizationId() organizationId: string,
    @Body({ schema: createUploadSchema }) body: CreateUploadDto,
  ) {
    return this.uploadService.execute(organizationId, body);
  }

  @ApiOperation({ summary: 'Verify an uploaded video or GIF' })
  @ApiConflictResponse({ description: '`media_not_uploaded`.' })
  @ApiResponse({ status: 400, description: '`media_not_found`.' })
  @ApiPayloadTooLargeResponse({ description: '`media_too_large`.' })
  @ApiUnsupportedMediaTypeResponse({ description: '`media_type_unsupported`.' })
  @OrganizationRoute()
  @Post(':id/complete')
  @HttpCode(200)
  complete(
    @CurrentOrganizationId() organizationId: string,
    @Param('id', ParseUUIDPipe) mediaId: string,
  ) {
    return this.completeService.execute(organizationId, mediaId);
  }

  @ApiOperation({ summary: 'Temporary address of a file, valid for 1 hour' })
  @ApiResponse({ status: 400, description: '`media_not_found`.' })
  @OrganizationRoute()
  @Get(':id/url')
  @Header('cache-control', 'no-store')
  url(
    @CurrentOrganizationId() organizationId: string,
    @Param('id', ParseUUIDPipe) mediaId: string,
  ) {
    return this.urlService.execute(organizationId, mediaId);
  }
}
