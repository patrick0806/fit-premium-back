import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { configureApp, createHttpAdapter } from '@config/app/configureApp';
import { MaskingLogger } from '@shared/logging/maskingLogger';

async function bootstrap() {
  const logger = new MaskingLogger();
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    createHttpAdapter(),
    // The payment webhook is authenticated over the raw body.
    { logger, rawBody: true },
  );

  app.enableShutdownHooks();
  await configureApp(app);

  await app.listen(process.env.PORT ?? 3005, '0.0.0.0');
}
await bootstrap();
