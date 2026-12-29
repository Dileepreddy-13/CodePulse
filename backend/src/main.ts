import 'dotenv/config';
import { initTracer } from './common/tracing/tracer';

// Initialize OpenTelemetry NodeSDK distributed tracing before application bootstrap
void initTracer();

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule } from '@nestjs/swagger';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { MmapAssetsService } from './modules/storage/mmap-assets.service';
import {
  buildOpenApi31Document,
  exportOpenApi31SpecToFile,
} from './openapi/openapi-31.builder';
import { TraceInterceptor } from './common/interceptors/trace.interceptor';
import { isAllowedHttpOrigin } from './common/config/http-cors';
import {
  applySecurityHeaders,
  shouldEnableSwagger,
} from './common/config/security-bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const isSpecExportOnly =
    configService.get<string>('OPENAPI_EXPORT_ONLY') === 'true';

  // Global Prefix
  app.setGlobalPrefix('api/v1', { exclude: ['metrics'] });

  // Security HTTP Headers
  const isProduction = configService.get<string>('NODE_ENV') === 'production';
  app.use((_req: unknown, res: Parameters<typeof applySecurityHeaders>[0], next: () => void) => {
    applySecurityHeaders(res, isProduction);
    next();
  });

  // Hardened CORS Configuration
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      return callback(null, isAllowedHttpOrigin(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-CSRF-Token',
      'X-XSRF-Token',
    ],
    exposedHeaders: ['x-csrf-token'],
  });

  // Global Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Global Interceptors
  app.useGlobalInterceptors(
    new TraceInterceptor(),
    new TransformInterceptor(),
  );

  // Strict OpenAPI 3.1.0 Specification Generation & Export
  const document = buildOpenApi31Document(app);
  const specPath = exportOpenApi31SpecToFile(document);
  if (
    shouldEnableSwagger({
      NODE_ENV: configService.get<string>('NODE_ENV'),
      ENABLE_SWAGGER: configService.get<string>('ENABLE_SWAGGER'),
    })
  ) {
    SwaggerModule.setup('api/docs', app, document as never);
  }

  const logger = new Logger('Bootstrap');

  if (isSpecExportOnly) {
    logger.log(`Exported OpenAPI 3.1.0 schema to ${specPath}`);
    process.exit(0);
  }

  // Hydrate memory-mapped static Monaco assets & WebAssembly runtimes into OS page cache
  const mmapAssets = app.get(MmapAssetsService, { strict: false });
  if (mmapAssets) {
    await mmapAssets.preloadMemoryMappedAssets();
  }

  const rawPort = configService.get<string>('PORT');
  const port = rawPort ? parseInt(rawPort, 10) : 3001;
  await app.listen(port, '0.0.0.0');
  logger.log(`Application is running on: http://0.0.0.0:${port}/api/v1`);
  logger.log(`Swagger OpenAPI 3.1 docs available at: http://0.0.0.0:${port}/api/docs`);
}
void bootstrap();
