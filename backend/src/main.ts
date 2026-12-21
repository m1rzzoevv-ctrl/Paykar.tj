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
      'Backend for the Korzinka 3D shop: categories, products, customers, orders and the admin panel.\n\n' +
        '**Public** routes (no lock icon) are for the shop web and mobile apps.\n\n' +
        '**Admin** routes (lock icon) need an admin token: call `POST /auth/login`, copy `accessToken`, ' +
        'press **Authorize** and paste it under **bearer**.\n\n' +
        '**Customer account** routes need a customer token: `POST /account/register` (sign-up) or ' +
        '`POST /account/login` (phone + password), then paste it under **customer**.\n\n' +
        'Roles: `super_admin` (everything, manages admins), `admin` (catalog, customers, orders), ' +
        '`manager` (orders and stock).\n\n' +
        "Prices are whole TJS (somoni). Lists return `{ data, meta }` and take `page` and `limit`.",
    )
    .setVersion('1.1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Admin token from POST /auth/login' })
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Customer token from POST /account/login or /account/register' },
      'customer',
    )
    .addTag('Auth', 'Admin sign-in')
    .addTag('Customer account', 'Customer sign-up, sign-in, profile and own orders')
    .addTag('Admin: dashboard', 'Numbers for the admin home page')
    .addTag('Admin: reports', 'Every sale of a period, counted')
    .addTag('Admin: admins', 'Managing admin accounts (super admin)')
    .addTag('Admin: telegram', 'New orders in Telegram (super admin)')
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
    swaggerOptions: { persistAuthorization: true, tagsSorter: 'none', docExpansion: 'none' },
  });

  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
await bootstrap();
