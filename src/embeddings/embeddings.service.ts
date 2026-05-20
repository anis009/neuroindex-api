import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';

@Injectable()
export class EmbeddingsService {
  private readonly dim = 768;

  constructor(private readonly config: ConfigService) {}

  private client(): AxiosInstance {
    const base = this.config.getOrThrow<string>('OLLAMA_URL').replace(/\/$/, '');
    return axios.create({
      baseURL: base,
      timeout: 120_000,
    });
  }

  async embed(text: string): Promise<number[]> {
    const model = this.config.getOrThrow<string>('OLLAMA_MODEL');
    try {
      const { data } = await this.client().post<{ embedding?: number[] }>(
        '/api/embeddings',
        { model, prompt: text },
      );
      const embedding = data.embedding;
      if (!embedding?.length) {
        throw new InternalServerErrorException('Ollama returned an empty embedding');
      }
      if (embedding.length !== this.dim) {
        throw new InternalServerErrorException(
          `Expected embedding dim ${this.dim}, got ${embedding.length}. Adjust prisma vector(N) or OLLAMA_MODEL.`,
        );
      }
      return embedding;
    } catch (e) {
      if (axios.isAxiosError(e) && e.code === 'ECONNREFUSED') {
        throw new ServiceUnavailableException(
          'Cannot reach Ollama for embeddings. Start Ollama or set OLLAMA_URL.',
        );
      }
      throw e;
    }
  }

  /** Parallel batches to speed up many chunks without hammering Ollama. */
  async embedMany(texts: string[], concurrency = 4): Promise<number[][]> {
    const results: number[][] = new Array(texts.length);
    for (let i = 0; i < texts.length; i += concurrency) {
      const batch = texts.slice(i, i + concurrency);
      const vectors = await Promise.all(batch.map((t) => this.embed(t)));
      vectors.forEach((v, j) => {
        results[i + j] = v;
      });
    }
    return results;
  }
}
