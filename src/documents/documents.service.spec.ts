import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { writeFile } from 'fs/promises';
import { dirname, resolve } from 'path';

import { EmbeddingsService } from '../embeddings/embeddings.service';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from './documents.service';
import { FileExtractionService } from './file-extraction.service';

jest.mock('fs/promises', () => ({
  mkdir: jest.fn().mockResolvedValue(undefined),
  writeFile: jest.fn().mockResolvedValue(undefined),
}));

describe('DocumentsService', () => {
  let service: DocumentsService;
  let config: { get: jest.Mock };
  let prisma: {
    document: {
      create: jest.Mock;
      update: jest.Mock;
    };
    $executeRawUnsafe: jest.Mock;
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    prisma = {
      document: {
        create: jest.fn().mockResolvedValue({ id: 'doc-id-1' }),
        update: jest.fn().mockResolvedValue({}),
      },
      $executeRawUnsafe: jest.fn().mockResolvedValue(1),
    };

    const embeddings = {
      embedMany: jest
        .fn()
        .mockResolvedValue([Array(768).fill(0.01), Array(768).fill(0.02)]),
    };

    const fileExtraction = {
      extract: jest.fn().mockResolvedValue({
        text: 'Hello world.\n\nSecond paragraph for chunking.',
        method: 'utf8',
      }),
    };

    config = {
      get: jest.fn((key: string) => {
        const values: Record<string, string> = {
          APP_URL: 'http://localhost:4000',
          UPLOAD_DIR: './uploads',
        };
        return values[key];
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmbeddingsService, useValue: embeddings },
        { provide: FileExtractionService, useValue: fileExtraction },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    service = module.get<DocumentsService>(DocumentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('stores the uploaded document with an HTTP storage URL', async () => {
    await service.ingestUpload({
      buffer: Buffer.from('Hello world.\n\nSecond paragraph for chunking.'),
      mimetype: 'text/plain',
      originalname: 'notes.txt',
    } as Express.Multer.File);

    const createCall = prisma.document.create.mock.calls[0][0];
    const storagePath = createCall.data.storagePath as string;

    expect(storagePath).toMatch(
      /^http:\/\/localhost:4000\/uploads\/.+\.txt$/,
    );
  });

  it('still writes the uploaded file to the configured upload directory', async () => {
    await service.ingestUpload({
      buffer: Buffer.from('Hello world.\n\nSecond paragraph for chunking.'),
      mimetype: 'text/plain',
      originalname: 'notes.txt',
    } as Express.Multer.File);

    const filePath = (writeFile as jest.Mock).mock.calls[0][0] as string;

    expect(dirname(filePath)).toBe(resolve('./uploads'));
    expect(filePath).toMatch(/\.txt$/);
  });
});
