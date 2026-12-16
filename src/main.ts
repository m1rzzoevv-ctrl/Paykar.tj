import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';
import { DbErrorFilter } from './common/db-error.filter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  // CORS_ORIGINS="https://korzinka.visage.my,http://localhost:5173"; empty = allow all
  const origins = process.env.CORS_ORIGINS?.split(',').map((s) => s.trim()).filter(Boolean);
  app.enableCors({ origin: origins?.length ? origins : true });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new DbErrorFilter());
  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('Korzinka API')
    .setDescription(
      'Backend for the Korzinka 3D shop: categories, products, customers and orders. ' +
        'Prices are whole UZS (so\'m). Lists return `{ data, meta }` and take `page` and `limit`.',
    )
    .setVersion('1.0.0')
    .addTag('Categories', 'Shop sections')
    .addTag('Products', 'Goods on the shelves')
    .addTag('Customers', 'People who buy')
    .addTag('Orders', 'Placing and tracking orders')
    .addTag('System', 'Info and health')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs/json',
    customSiteTitle: 'Korzinka API docs',
  });

  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
await bootstrap();
