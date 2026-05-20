import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { PrismaService } from './prisma/prisma.service';

describe('AppController', () => {
  let appController: AppController;

  const prismaMock = {
    document: {
      count: jest.fn().mockResolvedValue(0),
    },
  };

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [{ provide: PrismaService, useValue: prismaMock }],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('health', () => {
    it('should return status and document count', async () => {
      prismaMock.document.count.mockResolvedValueOnce(3);

      await expect(appController.health()).resolves.toEqual({
        success: true,
        message: 'NeuroIndex API Running',
        documents: 3,
      });
    });
  });
});
