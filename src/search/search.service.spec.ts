import { Test, TestingModule } from '@nestjs/testing';

import { EmbeddingsService } from '../embeddings/embeddings.service';
import { PrismaService } from '../prisma/prisma.service';
import { SearchService } from './search.service';

describe('SearchService', () => {
  let service: SearchService;
  let prisma: { $queryRawUnsafe: jest.Mock };

  beforeEach(async () => {
    prisma = {
      $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: EmbeddingsService,
          useValue: {
            embed: jest.fn().mockResolvedValue(Array(768).fill(0)),
          },
        },
      ],
    }).compile();

    service = module.get<SearchService>(SearchService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns filePath from the document storage path', async () => {
    prisma.$queryRawUnsafe.mockResolvedValueOnce([
      {
        chunkId: 'chunk-1',
        documentId: 'document-1',
        fileName: 'report.pdf',
        filePath: 'http://localhost:4000/uploads/report.pdf',
        chunkIndex: 0,
        content: 'Relevant content',
        score: '0.91',
      },
    ]);

    const hits = await service.semanticSearch('report', 1);

    expect(prisma.$queryRawUnsafe.mock.calls[0][0]).toContain(
      'd."storagePath" AS "filePath"',
    );
    expect(hits).toEqual([
      {
        chunkId: 'chunk-1',
        documentId: 'document-1',
        fileName: 'report.pdf',
        filePath: 'http://localhost:4000/uploads/report.pdf',
        chunkIndex: 0,
        content: 'Relevant content',
        score: 0.91,
      },
    ]);
  });
});
