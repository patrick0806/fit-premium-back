import { z } from 'zod';

/** Type and size are refused by the service, with their own codes. */
export const createUploadSchema = z.object({
  contentType: z.string().max(100).describe('`video/mp4` or `image/gif`.'),
  size: z.number().int().positive().describe('Exact size in bytes.'),
});
export type CreateUploadDto = z.infer<typeof createUploadSchema>;

export const createUploadResponse = z.object({
  id: z.uuid(),
  upload: z.object({
    url: z.string(),
    method: z.literal('PUT'),
    headers: z.record(z.string(), z.string()),
    expiresAt: z.iso.datetime(),
  }),
});
