
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

function parseCorsOrigins(raw?: string): boolean | string[] {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return process.env.NODE_ENV !== 'production'
      ? ['http://localhost:3000', 'http://127.0.0.1:3000']
      : false;
  }
  if (trimmed === '*') {
    return true;
  }
  return trimmed
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGIN);
  if (corsOrigins !== false) {
    app.enableCors({
      origin: corsOrigins,
      credentials: corsOrigins !== true,
    });
  }

  // Global validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  // Swagger configuration (disabled in production unless ENABLE_SWAGGER=true)
  if (
    process.env.NODE_ENV !== 'production' ||
    process.env.ENABLE_SWAGGER === 'true'
  ) {
    const config = new DocumentBuilder()
      .setTitle('Student Assignment and Grading Management System API')
      .setDescription(
        'API documentation for the Student Assignment and Grading Management System.',
      )
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          in: 'header',
        },
        'JWT-auth',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api', app, document);
  }

  const port = Number(process.env.PORT ?? 3003);
  const host = process.env.HOST?.trim() || '0.0.0.0';
  await app.listen(port, host);
}

void bootstrap();

