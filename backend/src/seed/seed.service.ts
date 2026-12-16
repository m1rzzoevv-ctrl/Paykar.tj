import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Category } from '../categories/category.entity.js';
import { Product } from '../products/product.entity.js';
import { SEED_CATEGORIES, SEED_PRODUCTS } from './seed.data.js';

/** Fills an empty database with sample categories and products. Turn off with SEED_DATA=false. */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly log = new Logger(SeedService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async onApplicationBootstrap() {
    if (process.env.SEED_DATA === 'false') return;
    await this.seed();
  }

  async seed() {
    const categories = this.dataSource.getRepository(Category);
    if ((await categories.count()) > 0) return;

    await this.dataSource.transaction(async (em) => {
      const saved = await em.save(Category, SEED_CATEGORIES.map((c) => em.create(Category, c)));
      const idBySlug = new Map(saved.map((c) => [c.slug, c.id]));
      await em.save(
        Product,
        SEED_PRODUCTS.map(({ cat, ...p }) => em.create(Product, { ...p, categoryId: idBySlug.get(cat)! })),
      );
    });
    this.log.log(`Seeded ${SEED_CATEGORIES.length} categories and ${SEED_PRODUCTS.length} products`);
  }
}
