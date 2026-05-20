import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { extname } from 'path';
import { OfficeParser } from 'officeparser';
import { createWorker, type Worker } from 'tesseract.js';

export type FileExtractionResult = {
  text: string;
  method: string;
};

type FileCategory = 'image' | 'text' | 'office' | 'unknown';

const TEXT_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.markdown',
  '.text',
  '.log',
  '.csv',
  '.json',
  '.xml',
  '.html',
  '.htm',
  '.css',
  '.js',
  '.ts',
  '.jsx',
  '.tsx',
  '.yaml',
  '.yml',
  '.env',
  '.ini',
  '.toml',
  '.svg',
]);

const OFFICE_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.odt',
  '.ods',
  '.odp',
  '.rtf',
]);

const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
  '.tif',
  '.tiff',
  '.heic',
  '.heif',
]);

function detectCategory(mimeType: string, fileName: string): FileCategory {
  const mime = (mimeType ?? '').toLowerCase();
  const name = (fileName ?? '').toLowerCase();
  const ext = extname(name);

  if (mime === 'image/svg+xml' || ext === '.svg') {
    return 'text';
  }
  if (mime.startsWith('image/') || IMAGE_EXTENSIONS.has(ext)) {
    return 'image';
  }
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    mime === 'application/javascript' ||
    mime === 'application/csv' ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }
  if (
    mime === 'application/pdf' ||
    mime.includes('officedocument') ||
    mime.includes('msword') ||
    mime.includes('ms-excel') ||
    mime.includes('ms-powerpoint') ||
    mime.includes('opendocument') ||
    mime === 'application/rtf' ||
    OFFICE_EXTENSIONS.has(ext)
  ) {
    return 'office';
  }
  return 'unknown';
}

function tryDecodeUtf8(buffer: Buffer): string | null {
  const text = buffer.toString('utf8').trim();
  if (!text) {
    return null;
  }
  let printable = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (
      ch === '\n' ||
      ch === '\r' ||
      ch === '\t' ||
      (code >= 32 && code <= 126) ||
      code > 160
    ) {
      printable++;
    }
  }
  if (printable / text.length < 0.85) {
    return null;
  }
  return text;
}

function fallbackMetadata(
  fileName: string,
  mimeType: string,
  sizeBytes: number,
): string {
  return [
    `File: ${fileName || 'upload'}`,
    `Type: ${mimeType || 'application/octet-stream'}`,
    `Size: ${sizeBytes} bytes`,
    'No readable text could be extracted; search may match filename and metadata only.',
  ].join('\n');
}

@Injectable()
export class FileExtractionService implements OnModuleDestroy {
  private readonly logger = new Logger(FileExtractionService.name);
  private ocrWorker: Worker | null = null;
  private ocrInit: Promise<Worker> | null = null;

  async onModuleDestroy(): Promise<void> {
    if (this.ocrWorker) {
      await this.ocrWorker.terminate();
      this.ocrWorker = null;
    }
  }

  async extract(
    buffer: Buffer,
    mimeType: string,
    fileName: string,
  ): Promise<FileExtractionResult> {
    const category = detectCategory(mimeType, fileName);

    if (category === 'text') {
      const text = buffer.toString('utf8').trim();
      if (text) {
        return { text, method: 'utf8' };
      }
    }

    if (category === 'image') {
      const ocrText = await this.extractImageText(buffer);
      if (ocrText) {
        return { text: ocrText, method: 'tesseract-ocr' };
      }
    }

    if (category === 'office' || category === 'unknown') {
      const officeText = await this.extractOfficeText(buffer);
      if (officeText) {
        return { text: officeText, method: 'officeparser' };
      }
    }

    const utf8 = tryDecodeUtf8(buffer);
    if (utf8) {
      return { text: utf8, method: 'utf8-heuristic' };
    }

    return {
      text: fallbackMetadata(fileName, mimeType, buffer.length),
      method: 'metadata-fallback',
    };
  }

  private async getOcrWorker(): Promise<Worker> {
    if (this.ocrWorker) {
      return this.ocrWorker;
    }
    this.ocrInit ??= (async () => {
      const worker = await createWorker('eng');
      this.ocrWorker = worker;
      return worker;
    })();
    return this.ocrInit;
  }

  private async extractImageText(buffer: Buffer): Promise<string | null> {
    try {
      const worker = await this.getOcrWorker();
      const { data } = await worker.recognize(buffer);
      const text = data.text?.trim();
      return text || null;
    } catch (err) {
      this.logger.warn(
        `Image OCR failed for upload: ${err instanceof Error ? err.message : err}`,
      );
      return null;
    }
  }

  private async extractOfficeText(buffer: Buffer): Promise<string | null> {
    try {
      const ast = await OfficeParser.parseOffice(buffer, { ocr: true });
      const converted = await ast.to('text');
      const text =
        typeof converted.value === 'string' ? converted.value.trim() : '';
      return text || null;
    } catch (err) {
      this.logger.warn(
        `Office/PDF parse failed: ${err instanceof Error ? err.message : err}`,
      );
      return null;
    }
  }
}
