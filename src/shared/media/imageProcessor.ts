import { Injectable } from '@nestjs/common';
import sharp from 'sharp';
import { imageTooLarge, imageTypeUnsupported } from '@shared/brand/errors';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** Against small files that explode when decompressed. */
export const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_SIDE = 1600;
const THUMBNAIL_SIDE = 160;

/** By the content of the file: the declared type and name are not trusted. */
function isAcceptedFormat(data: Buffer): boolean {
  const hex = data.subarray(0, 12).toString('hex');
  return (
    hex.startsWith('89504e470d0a1a0a') ||
    hex.startsWith('ffd8ff') ||
    (hex.startsWith('52494646') && hex.slice(16) === '57454250')
  );
}

export interface ProcessedImage {
  data: Buffer;
  width: number;
  height: number;
}

/**
 * Re-encodes to WebP: applies the orientation, limits the size and drops every
 * metadata, such as the GPS of a phone photo, and anything hidden in the file.
 */
@Injectable()
export class ImageProcessor {
  async process(input: Buffer): Promise<ProcessedImage> {
    if (!isAcceptedFormat(input)) {
      throw imageTypeUnsupported();
    }
    try {
      const { data, info } = await sharp(input, {
        limitInputPixels: MAX_IMAGE_PIXELS,
        failOn: 'error',
      })
        .rotate()
        .resize({
          width: MAX_SIDE,
          height: MAX_SIDE,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      return { data, width: info.width, height: info.height };
    } catch (error) {
      if (/pixel limit/i.test((error as Error).message)) {
        throw imageTooLarge();
      }
      throw imageTypeUnsupported();
    }
  }

  /** A square cut of an image already processed, to show beside a name. */
  thumbnail(image: Buffer): Promise<Buffer> {
    return sharp(image)
      .resize({ width: THUMBNAIL_SIDE, height: THUMBNAIL_SIDE, fit: 'cover' })
      .webp({ quality: 75 })
      .toBuffer();
  }
}
