import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { static as serveStatic } from 'express';
import { resolve } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true }),
  );
  const uploadDir = resolve(process.env.UPLOAD_DIR ?? './uploads');
  const publicUploadPath = `/${(
    process.env.UPLOAD_PUBLIC_PATH ?? 'uploads'
  ).replace(/^\/+|\/+$/g, '')}`;

  app.use(publicUploadPath, serveStatic(uploadDir));

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
