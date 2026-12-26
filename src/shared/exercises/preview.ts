import { z } from 'zod';
import { MediaKind, type ExerciseMedia } from '@config/database/schema';

/** What is shown of a file beside the name of an exercise. */
export const previewFields = {
  mediaKind: z.enum(MediaKind).nullable().describe('Of the stored file.'),
  thumbnailUrl: z
    .string()
    .nullable()
    .describe('Temporary address of the small version of a still image.'),
};

export interface MediaPreview {
  mediaKind: MediaKind | null;
  thumbnailUrl: string | null;
}

/** By media id. */
export type MediaPreviews = ReadonlyMap<string, MediaPreview>;
/** The records of the files a tree or a list points at, by id. */
export type MediaRecords = ReadonlyMap<string, ExerciseMedia>;

const NONE: MediaPreview = { mediaKind: null, thumbnailUrl: null };

export const previewOf = (
  previews: MediaPreviews | undefined,
  mediaId: string | null,
): MediaPreview => (mediaId && previews?.get(mediaId)) || NONE;
