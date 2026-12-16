import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginationQueryDto, toPage } from '../common/pagination.js';
import { Product } from '../products/product.entity.js';
import { Category } from './category.entity.js';
import { CreateCategoryDto, UpdateCategoryDto } from './categories.dto.js';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category) private readonly repo: Repository<Category>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  create(dto: CreateCategoryDto) {
    return this.repo.save(this.repo.create(dto));
  }

  async findAll(q: PaginationQueryDto) {
    const [rows, total] = await this.repo.findAndCount({
      order: { sortOrder: 'ASC', id: 'ASC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });

    const counts = rows.length
      ? await this.products
          .createQueryBuilder('p')
          .select('p.categoryId', 'categoryId')
          .addSelect('COUNT(*)::int', 'count')
          .where('p.categoryId IN (:...ids)', { ids: rows.map((c) => c.id) })
          .groupBy('p.categoryId')
          .getRawMany<{ categoryId: number; count: number }>()
      : [];
    const countById = new Map(counts.map((r) => [Number(r.categoryId), Number(r.count)]));

    const data = rows.map((c) => ({ ...c, productCount: countById.get(c.id) ?? 0 }));
    return toPage(data, total, q);
  }

  async findOne(id: number) {
    const category = await this.repo.findOneBy({ id });
    if (!category) throw new NotFoundException(`Category ${id} not found`);
    return category;
  }

  async findBySlug(slug: string) {
    const category = await this.repo.findOneBy({ slug });
    if (!category) throw new NotFoundException(`Category "${slug}" not found`);
    return category;
  }

  async update(id: number, dto: UpdateCategoryDto) {
    const category = await this.findOne(id);
    return this.repo.save(this.repo.merge(category, dto));
  }

  async remove(id: number) {
    const category = await this.findOne(id);
    const count = await this.products.countBy({ categoryId: id });
    if (count > 0) {
      throw new ConflictException(`Category has ${count} products. Move or delete them first.`);
    }
    await this.repo.remove(category);
  }
}
