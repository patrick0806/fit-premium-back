import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { BrandLogo, LOGO_CID } from '../brandLogo';

const build = (getBuffer: () => Promise<Buffer>) =>
  new BrandLogo({ getBuffer: vi.fn(getBuffer) } as never);

const webp = () =>
  sharp({
    create: { width: 1600, height: 400, channels: 4, background: '#000' },
  })
    .webp()
    .toBuffer();

describe('BrandLogo', () => {
  it('attaches a small PNG and says how to show it', async () => {
    const logo = await build(webp).load('organizations/o/brand/i.webp');

    expect(logo?.context.logo).toEqual({ width: 200, height: 50 });
    expect(logo?.attachments[0]).toMatchObject({
      cid: LOGO_CID,
      contentType: 'image/png',
    });
    const meta = await sharp(logo?.attachments[0].content).metadata();
    expect(meta.format).toBe('png');
  });

  it('is nothing without a logo', async () => {
    await expect(build(webp).load(null)).resolves.toBeNull();
  });

  it('never holds the message when the file cannot be read', async () => {
    const broken = build(() => Promise.reject(new Error('missing')));

    await expect(
      broken.load('organizations/o/brand/i.webp'),
    ).resolves.toBeNull();
  });
});
