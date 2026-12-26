import { MediaKind } from '@config/database/schema';

const MB = 1024 * 1024;

export const MAX_ORGANIZATION_MEDIA_BYTES = 2 * 1024 * MB;
export const UNUSED_MEDIA_LIFETIME_MS = 24 * 60 * 60 * 1000;

/** What the browser sends straight to the storage. Images go through the API. */
export const DIRECT_UPLOADS = {
  'video/mp4': { kind: MediaKind.VIDEO, maxBytes: 50 * MB },
  'image/gif': { kind: MediaKind.GIF, maxBytes: 10 * MB },
} as const;

export type DirectUploadType = keyof typeof DIRECT_UPLOADS;

export const isDirectUploadType = (type: string): type is DirectUploadType =>
  Object.hasOwn(DIRECT_UPLOADS, type);

/** By the first bytes: the declared type is not trusted. */
export function matchesContent(type: string, head: Buffer): boolean {
  if (type === 'video/mp4') {
    return head.subarray(4, 8).toString('latin1') === 'ftyp';
  }
  const signature = head.subarray(0, 6).toString('latin1');
  return type === 'image/gif' && ['GIF87a', 'GIF89a'].includes(signature);
}

const EXTENSIONS: Record<string, string> = {
  'video/mp4': 'mp4',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

/** Where the browser writes. The signed address never reaches the final key. */
export const uploadKey = (organizationId: string | null, mediaId: string) =>
  `uploads/${organizationId ?? 'catalog'}/${mediaId}`;

/** Every private file stays under the organization, to be removed with it. */
const folderOf = (organizationId: string | null) =>
  organizationId ? `organizations/${organizationId}` : 'catalog';

export const mediaKey = (media: {
  id: string;
  organizationId: string | null;
  contentType: string;
}) =>
  `${folderOf(media.organizationId)}/exercises/${media.id}.${EXTENSIONS[media.contentType]}`;

export const thumbnailKey = (media: {
  id: string;
  organizationId: string | null;
}) =>
  `${folderOf(media.organizationId)}/exercises/${media.id}.thumb.webp`;
