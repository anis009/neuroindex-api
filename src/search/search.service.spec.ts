import { Test, TestingModule } from '@nestjs/testing';

import { EmbeddingsService } from '../embeddings/embeddings.service';
import { PrismaService } from '../prisma/prisma.service';
import { SearchService } from './search.service';

describe('SearchService', () => {
  let service: SearchService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        {
          provide: PrismaService,
          useValue: { $queryRawUnsafe: jest.fn().mockResolvedValue([]) },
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
});
