// Mon Budget - bootstrap de l'API NestJS
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
// @types/cookie-parser fourni par Express ; import direct toléré en TS

declare module 'express-serve-static-core' {
  interface Request {}
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: false });

  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidUnknownValues: false, transform: true }),
  );

  // Documentation Swagger/OpenAPI (LIV-07)
  const config = new DocumentBuilder()
    .setTitle('Mon Budget API')
    .setDescription('API REST de Mon Budget - gestion de budget personnel (V1.0)')
    .setVersion('1.0')
    .addCookieAuth('session')
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));

  const port = process.env.PORT ? Number(process.env.PORT) : 3001;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Mon Budget API démarrée sur http://localhost:${port} (Swagger: /api/docs)`);
}
bootstrap();
