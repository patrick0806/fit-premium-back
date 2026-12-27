import { z } from 'zod';
import { MediaKind } from '@config/database/schema';

export const ownMediaResponse = z.object({
  kind: z.enum(MediaKind),
  animation: z.boolean().describe('Played on its own, in a loop.'),
  url: z.string().describe('Temporary address of the file.'),
  expiresAt: z.iso.datetime(),
});
