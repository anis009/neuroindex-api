import { Body, Controller, Post } from '@nestjs/common';

import { SearchQueryDto } from './dto/search-query.dto';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Post()
  async search(@Body() body: SearchQueryDto) {
    const limit = body.limit ?? 10;
    const hits = await this.searchService.semanticSearch(body.query, limit);
    return { query: body.query, limit, hits };
  }
}
