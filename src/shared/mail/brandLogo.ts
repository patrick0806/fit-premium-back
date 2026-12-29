import { Injectable, Logger } from '@nestjs/common';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import sharp from 'sharp';

export const LOGO_CID = 'brand-logo';
/** Shown at half this size, for sharp screens. */
const MAX_WIDTH = 400;
const MAX_HEIGHT = 112;

/**
 * The logo of a personal as part of the message: it shows without loading
 * anything from outside, as PNG because some readers do not open WebP.
 */
@Injectable()
export class BrandLogo {
  private readonly logger = new Logger(BrandLogo.name);

  constructor(@InjectDisk('files') private readonly disk: StorageDisk) {}

  /** A logo that cannot be read never holds a message back. */
  async load(key: string | null | undefined) {
    if (!key) {
      return null;
    }
    try {
      const { data, info } = await sharp(await this.disk.getBuffer(key))
        .resize({
          width: MAX_WIDTH,
          height: MAX_HEIGHT,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .png()
        .toBuffer({ resolveWithObject: true });
      return {
        context: {
          logo: {
            width: Math.round(info.width / 2),
            height: Math.round(info.height / 2),
          },
        },
        attachments: [
          {
            cid: LOGO_CID,
            filename: 'logo.png',
            content: data,
            contentType: 'image/png',
          },
        ],
      };
    } catch {
      this.logger.warn(`Logo could not be attached to a mail: ${key}`);
      return null;
    }
  }
}
