import {
  Controller,
  Get,
  HttpCode,
  Put,
  Req,
  Res,
  type StreamableFile,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  InjectDisk,
  receiveSignedUpload,
  serveSignedUrl,
  type StorageDisk,
} from '@nestjs/storage';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';

/**
 * Plays the part of the bucket where there is none: the signature in the
 * address is the authorization.
 */
@ApiExcludeController()
@Public()
@Controller('files')
export class FilesController {
  constructor(@InjectDisk('files') private readonly disk: StorageDisk) {}

  @Get()
  read(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) res: FastifyReply,
  ): Promise<StreamableFile | undefined> {
    // The frontend is another origin, and the default policy would hide it.
    res.header('cross-origin-resource-policy', 'cross-origin');
    return serveSignedUrl(this.disk, { req, res });
  }

  @Put()
  @HttpCode(200)
  async write(@Req() req: FastifyRequest): Promise<void> {
    await receiveSignedUpload(this.disk, { req });
  }
}
