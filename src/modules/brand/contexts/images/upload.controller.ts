import {
  BadRequestException,
  Controller,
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
  ApiTags,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import { MAX_IMAGE_BYTES } from '@shared/media/imageProcessor';
import { UploadImageService } from './upload.service';

@ApiTags(API_TAGS.BRAND)
@Controller()
export class UploadImageController {
  constructor(private readonly service: UploadImageService) {}

  @ApiOperation({
    summary: 'Upload an image',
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
  @ApiConflictResponse({ description: '`image_limit_reached`.' })
  @ApiPayloadTooLargeResponse({ description: 'File or image too large.' })
  @ApiUnsupportedMediaTypeResponse({ description: '`image_type_unsupported`.' })
  @OrganizationRoute()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
    }),
  )
  @Post('images')
  upload(
    @CurrentOrganizationId() organizationId: string,
    @UploadedFile() file?: { buffer: Buffer },
  ) {
    if (!file) {
      throw new BadRequestException('Send the image in the `file` field');
    }
    return this.service.execute(organizationId, file.buffer);
  }
}
