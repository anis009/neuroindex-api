import { extname } from 'path';

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'text/plain': '.txt',
  'text/markdown': '.md',
  'application/json': '.json',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    '.docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
    '.xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation':
    '.pptx',
};

/** Preserve original extension when saving uploads. */
export function storageExtension(
  originalName: string,
  mimeType: string,
): string {
  const fromName = extname(originalName ?? '').toLowerCase();
  if (fromName && fromName.length <= 12) {
    return fromName;
  }
  const mime = (mimeType ?? '').toLowerCase();
  return MIME_TO_EXT[mime] ?? '.bin';
}
