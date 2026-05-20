import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';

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

  beforeEach(async () => {
    const prisma = {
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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmbeddingsService, useValue: embeddings },
        { provide: FileExtractionService, useValue: fileExtraction },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('/tmp/neuroindex-test-uploads') },
        },
      ],
    }).compile();

    service = module.get<DocumentsService>(DocumentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
