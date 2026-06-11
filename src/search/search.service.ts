import { Injectable } from '@nestjs/common';

import { EmbeddingsService } from '../embeddings/embeddings.service';
import { toVectorLiteral } from '../lib/vector-sql';
import { PrismaService } from '../prisma/prisma.service';

export type SemanticSearchHit = {
  chunkId: string;
  documentId: string;
  fileName: string;
  filePath: string;
  chunkIndex: number;
  content: string;
  /** Higher is more similar (1 - cosine distance, for normalized embeddings). */
  score: number;
};

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
  ) {}

  async semanticSearch(
    query: string,
    limit = 10,
  ): Promise<SemanticSearchHit[]> {
    const qv = await this.embeddings.embed(query);
    const vec = toVectorLiteral(qv);

    const rows = await this.prisma.$queryRawUnsafe<
      {
        chunkId: string;
        documentId: string;
        fileName: string;
        filePath: string;
        chunkIndex: number;
        content: string;
        score: number;
      }[]
    >(
      `SELECT c."id" AS "chunkId",
              c."documentId" AS "documentId",
              d."fileName" AS "fileName",
              d."storagePath" AS "filePath",
              c."chunkIndex" AS "chunkIndex",
              c."content" AS "content",
              (1 - (c.embedding <=> $1::vector))::float8 AS "score"
       FROM "DocumentChunk" c
       INNER JOIN "Document" d ON d."id" = c."documentId"
       WHERE c.embedding IS NOT NULL
       ORDER BY c.embedding <=> $1::vector
       LIMIT $2`,
      vec,
      limit,
    );

    return rows.map((r) => ({
      chunkId: r.chunkId,
      documentId: r.documentId,
      fileName: r.fileName,
      filePath: r.filePath,
      chunkIndex: r.chunkIndex,
      content: r.content,
      score: Number(r.score),
    }));
  }
}
