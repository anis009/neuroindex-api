import { Controller, Get } from '@nestjs/common';

import { PrismaService } from './prisma/prisma.service';

@Controller()
export class AppController {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async health() {
    const count =
      await this.prisma.document.count();

    return {
      success: true,
      message: 'NeuroIndex API Running',
      documents: count,
    };
  }
}