/** Split plain text into overlapping windows for embedding. */
export function chunkText(
  text: string,
  options: { maxChars: number; overlapChars: number } = {
    maxChars: 1200,
    overlapChars: 150,
  },
): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  const { maxChars, overlapChars } = options;
  if (maxChars < 64 || overlapChars < 0 || overlapChars >= maxChars) {
    throw new Error('invalid chunking options');
  }

  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    const end = Math.min(start + maxChars, normalized.length);
    const slice = normalized.slice(start, end).trim();
    if (slice.length > 0) {
      chunks.push(slice);
    }
    if (end >= normalized.length) {
      break;
    }
    const nextStart = end - overlapChars;
    start = nextStart > start ? nextStart : end;
  }
  return chunks;
}
