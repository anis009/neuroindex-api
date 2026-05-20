/** pgvector literal for parameterized queries (values are numeric only). */
export function toVectorLiteral(embedding: number[]): string {
  if (!embedding.every((n) => Number.isFinite(n))) {
    throw new Error('embedding must contain only finite numbers');
  }
  return `[${embedding.join(',')}]`;
}
