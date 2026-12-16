import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toPage } from '../common/pagination.js';
import { Category } from '../categories/category.entity.js';
import { Product } from './product.entity.js';
import { CreateProductDto, ProductQueryDto, UpdateProductDto } from './products.dto.js';

const SORTS = {
  newest: ['p.id', 'DESC'],
  price_asc: ['p.price', 'ASC'],
  price_desc: ['p.price', 'DESC'],
  name: ['p.name', 'ASC'],
} as const;

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly repo: Repository<Product>,
    @InjectRepository(Category) private readonly categories: Repository<Category>,
  ) {}

  private async assertCategory(id: number) {
    if (!(await this.categories.existsBy({ id }))) {
      throw new BadRequestException(`Category ${id} does not exist`);
    }
  }

  async create(dto: CreateProductDto) {
    await this.assertCategory(dto.categoryId);
    const saved = await this.repo.save(this.repo.create(dto));
    return this.findOne(saved.id);
  }

  async findAll(q: ProductQueryDto) {
    const qb = this.repo.createQueryBuilder('p').leftJoinAndSelect('p.category', 'c');

    if (!q.includeInactive) qb.andWhere('p.isActive = true');
    if (q.search) qb.andWhere('(p.name ILIKE :s OR p.brand ILIKE :s)', { s: `%${q.search}%` });
    if (q.categoryId) qb.andWhere('p.categoryId = :cid', { cid: q.categoryId });
    if (q.category) qb.andWhere('c.slug = :slug', { slug: q.category });
    if (q.minPrice !== undefined) qb.andWhere('p.price >= :min', { min: q.minPrice });
    if (q.maxPrice !== undefined) qb.andWhere('p.price <= :max', { max: q.maxPrice });
    if (q.onSale) qb.andWhere('p.oldPrice IS NOT NULL AND p.oldPrice > p.price');
    if (q.inStock) qb.andWhere('p.stock > 0');

    const [col, dir] = SORTS[q.sort ?? 'newest'];
    qb.orderBy(col, dir).addOrderBy('p.id', 'ASC');

    const [rows, total] = await qb
      .skip((q.page - 1) * q.limit)
      .take(q.limit)
      .getManyAndCount();
    return toPage(rows, total, q);
  }

  async findOne(id: number) {
    const product = await this.repo.findOne({ where: { id }, relations: { category: true } });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    return product;
  }

  async findBySku(sku: string) {
    const product = await this.repo.findOne({ where: { sku }, relations: { category: true } });
    if (!product) throw new NotFoundException(`Product "${sku}" not found`);
    return product;
  }

  async update(id: number, dto: UpdateProductDto) {
    const product = await this.repo.findOneBy({ id });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    if (dto.categoryId !== undefined) await this.assertCategory(dto.categoryId);
    await this.repo.save(this.repo.merge(product, dto));
    return this.findOne(id);
  }

  async changeStock(id: number, delta: number) {
    const result = await this.repo
      .createQueryBuilder()
      .update(Product)
      .set({ stock: () => `"stock" + :delta` })
      .where('id = :id AND "stock" + :delta >= 0', { id, delta })
      .execute();
    if (!result.affected) {
      await this.findOne(id); // throws 404 if missing
      throw new BadRequestException('Stock cannot go below 0');
    }
    return this.findOne(id);
  }

  async remove(id: number) {
    const product = await this.repo.findOneBy({ id });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    await this.repo.remove(product);
  }
}
