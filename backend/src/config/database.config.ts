import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { Category } from '../categories/category.entity.js';
import { Product } from '../products/product.entity.js';
import { Customer } from '../customers/customer.entity.js';
import { Order } from '../orders/order.entity.js';
import { OrderItem } from '../orders/order-item.entity.js';
import { Admin } from '../admins/admin.entity.js';

export const ENTITIES = [Category, Product, Customer, Order, OrderItem, Admin];

const isTrue = (v: string | undefined, fallback: boolean) =>
  v === undefined || v === '' ? fallback : ['1', 'true', 'yes'].includes(v.toLowerCase());

/**
 * Railway gives DATABASE_URL. Locally you can use either DATABASE_URL
 * or the separate DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME values.
 */
export function databaseConfig(env: NodeJS.ProcessEnv = process.env): TypeOrmModuleOptions {
  const ssl = isTrue(env.DB_SSL, false) ? { rejectUnauthorized: false } : false;
  const common = {
    type: 'postgres' as const,
    entities: ENTITIES,
    synchronize: isTrue(env.DB_SYNC, true),
    logging: isTrue(env.DB_LOGGING, false),
    ssl,
  };

  if (env.DATABASE_URL) {
    return { ...common, url: env.DATABASE_URL };
  }

  return {
    ...common,
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5432),
    username: env.DB_USER ?? 'postgres',
    password: env.DB_PASSWORD ?? '',
    database: env.DB_NAME ?? 'korzinka',
  };
}
