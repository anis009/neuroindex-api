import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join, resolve } from 'path';

import { EmbeddingsService } from '../embeddings/embeddings.service';
import { chunkText } from '../lib/chunk-text';
import { storageExtension } from '../lib/storage-extension';
import { toVectorLiteral } from '../lib/vector-sql';
import { PrismaService } from '../prisma/prisma.service';
import { FileExtractionService } from './file-extraction.service';

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
    private readonly config: ConfigService,
    private readonly fileExtraction: FileExtractionService,
  ) {}

  async ingestUpload(file: Express.Multer.File): Promise<{
    documentId: string;
    chunkCount: number;
    status: string;
    extractionMethod: string;
  }> {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Missing file body');
    }

    const { text, method } = await this.fileExtraction.extract(
      file.buffer,
      file.mimetype ?? 'application/octet-stream',
      file.originalname ?? 'upload',
    );

    const chunks = chunkText(text);
    if (chunks.length === 0) {
      throw new BadRequestException('File is empty or whitespace only');
    }

    const uploadDir = resolve(
      this.config.get<string>('UPLOAD_DIR') ?? './uploads',
    );
    await mkdir(uploadDir, { recursive: true });
    const ext = storageExtension(file.originalname ?? '', file.mimetype ?? '');
    const storedName = `${randomUUID()}${ext}`;
    const filePath = join(uploadDir, storedName);
    const storagePath = this.buildStorageUrl(storedName);
    await writeFile(filePath, file.buffer);

    const document = await this.prisma.document.create({
      data: {
        fileName: file.originalname ?? storedName,
        mimeType: file.mimetype || 'application/octet-stream',
        storagePath,
        status: 'processing',
      },
    });

    try {
      const vectors = await this.embeddings.embedMany(chunks);

      for (let i = 0; i < chunks.length; i++) {
        const chunkId = randomUUID();
        const vec = toVectorLiteral(vectors[i]);
        await this.prisma.$executeRawUnsafe(
          `INSERT INTO "DocumentChunk" ("id", "documentId", "chunkIndex", "content", "embedding", "createdAt")
           VALUES ($1::uuid, $2::uuid, $3::int, $4, $5::vector, NOW())`,
          chunkId,
          document.id,
          i,
          chunks[i],
          vec,
        );
      }

      await this.prisma.document.update({
        where: { id: document.id },
        data: { status: 'ready' },
      });

      this.logger.log(
        `Ingested document ${document.id}: ${chunks.length} chunks (${method})`,
      );

      return {
        documentId: document.id,
        chunkCount: chunks.length,
        status: 'ready',
        extractionMethod: method,
      };
    } catch (err) {
      await this.prisma.document.update({
        where: { id: document.id },
        data: { status: 'failed' },
      });
      throw err;
    }
  }

  private buildStorageUrl(storedName: string): string {
    const baseUrl =
      this.config.get<string>('APP_URL') ??
      this.config.get<string>('BASE_URL') ??
      `http://localhost:${this.config.get<string>('PORT') ?? 3000}`;
    const publicUploadPath = (
      this.config.get<string>('UPLOAD_PUBLIC_PATH') ?? 'uploads'
    ).replace(/^\/+|\/+$/g, '');
    const storageUrlPath = [publicUploadPath, encodeURIComponent(storedName)]
      .filter(Boolean)
      .join('/');

    return new URL(`/${storageUrlPath}`, baseUrl).toString();
  }
}
