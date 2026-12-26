import type { MediaSigner } from '../mediaSigner';

/** A signer for services whose test is not about the files. */
export const noPreviews = {
  previews: async () => new Map(),
} as unknown as MediaSigner;
