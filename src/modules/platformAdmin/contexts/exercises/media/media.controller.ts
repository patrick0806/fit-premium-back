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
import { AdminRoute } from '@shared/decorators/adminRoute.decorator';
import { MAX_IMAGE_BYTES } from '@shared/media/imageProcessor';
import {
  createUploadResponse,
  createUploadSchema,
  type CreateUploadDto,
} from '@modules/exercises/contexts/media/upload/upload.schema';
import { CatalogMediaService } from './media.service';

const UPLOADS = { default: { limit: 30, ttl: minutes(1) } };

@ApiTags(API_TAGS.ADMIN)
@AdminRoute()
@Controller('exercises/media')
export class AdminExerciseMediaController {
  constructor(private readonly service: CatalogMediaService) {}

  @ApiOperation({
    summary: 'Upload an image of the catalog',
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
  @ApiPayloadTooLargeResponse({ description: '`media_too_large`.' })
  @ApiUnsupportedMediaTypeResponse({ description: '`media_type_unsupported`.' })
  @Throttle(UPLOADS)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
    }),
  )
  @Post('images')
  image(@UploadedFile() file?: { buffer: Buffer }) {
    if (!file) {
      throw new BadRequestException('Send the image in the `file` field');
    }
    return this.service.image(file.buffer);
  }

  @ApiOperation({
    summary: 'Authorize the upload of a video or GIF',
    description:
      'MP4 up to 50 MB or GIF up to 10 MB. Send the file with `PUT` to the address, within 15 minutes, then complete.',
  })
  @ApiResponse({ status: 201, standardSchema: createUploadResponse })
  @ApiPayloadTooLargeResponse({ description: '`media_too_large`.' })
  @ApiUnsupportedMediaTypeResponse({ description: '`media_type_unsupported`.' })
  @Throttle(UPLOADS)
  @Post('uploads')
  @Header('cache-control', 'no-store')
  upload(@Body({ schema: createUploadSchema }) body: CreateUploadDto) {
    return this.service.upload(body);
  }

  @ApiOperation({ summary: 'Verify an uploaded video or GIF' })
  @ApiConflictResponse({ description: '`media_not_uploaded`.' })
  @ApiResponse({ status: 400, description: '`media_not_found`.' })
  @ApiPayloadTooLargeResponse({ description: '`media_too_large`.' })
  @ApiUnsupportedMediaTypeResponse({ description: '`media_type_unsupported`.' })
  @Post(':id/complete')
  @HttpCode(200)
  complete(@Param('id', ParseUUIDPipe) mediaId: string) {
    return this.service.complete(mediaId);
  }

  @ApiOperation({ summary: 'Temporary address of a file, valid for 1 hour' })
  @ApiResponse({ status: 400, description: '`media_not_found`.' })
  @Get(':id/url')
  @Header('cache-control', 'no-store')
  url(@Param('id', ParseUUIDPipe) mediaId: string) {
    return this.service.url(mediaId);
  }
}
