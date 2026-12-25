import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { ImageProcessor } from '../imageProcessor';

const processor = new ImageProcessor();
const blank = (width: number, height: number, channels: 3 | 4 = 3) =>
  sharp({
    create: {
      width,
      height,
      channels,
      background: { r: 200, g: 0, b: 0, alpha: 0.5 },
    },
  });
const read = async (input: Buffer) =>
  sharp((await processor.process(input)).data).metadata();
const unsupported = { status: 415, errorCode: 'image_type_unsupported' };

describe('ImageProcessor', () => {
  it.each(['png', 'jpeg', 'webp'] as const)(
    'turns %s into WebP',
    async (format) => {
      const input = await blank(40, 20).toFormat(format).toBuffer();

      expect(await read(input)).toMatchObject({
        format: 'webp',
        width: 40,
        height: 20,
      });
    },
  );

  it('applies the orientation and drops the GPS of a photo', async () => {
    const input = await blank(40, 20)
      .withExif({ IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '23/1 33/1 0/1' } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();

    const output = await read(input);

    expect(output).toMatchObject({ width: 20, height: 40 });
    expect(output.exif).toBeUndefined();
    expect(output.orientation).toBeUndefined();
  });

  it('keeps transparency', async () => {
    const input = await blank(10, 10, 4).png().toBuffer();

    expect((await read(input)).hasAlpha).toBe(true);
  });

  it('limits the longest side to 1600, without enlarging', async () => {
    expect(await read(await blank(3200, 1000).png().toBuffer())).toMatchObject({
      width: 1600,
      height: 500,
    });
    expect(await read(await blank(10, 10).png().toBuffer())).toMatchObject({
      width: 10,
    });
  });

  it.each([
    [
      'SVG',
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    ],
    ['HTML', '<!doctype html><script>alert(1)</script>'],
    ['text', 'not an image'],
  ])('refuses %s whatever it declares to be', async (_case, text) => {
    await expect(processor.process(Buffer.from(text))).rejects.toMatchObject(
      unsupported,
    );
  });

  it('refuses a corrupted file', async () => {
    const png = await blank(100, 100).png().toBuffer();

    await expect(processor.process(png.subarray(0, 60))).rejects.toMatchObject(
      unsupported,
    );
  });

  it('refuses too many pixels', async () => {
    const huge = await blank(8000, 6000).png().toBuffer();

    await expect(processor.process(huge)).rejects.toMatchObject({
      status: 413,
      errorCode: 'image_too_large',
    });
  }, 30_000);
});
