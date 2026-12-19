import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, OneToMany, type Relation } from 'typeorm';
import { BaseEntity } from '../common/base.entity.js';
import type { Product } from '../products/product.entity.js';

@Entity('categories')
export class Category extends BaseEntity {
  @ApiProperty({ example: 'dairy', description: 'Unique short code used in URLs' })
  @Column({ length: 60, unique: true })
  slug: string;

  @ApiProperty({ example: 'Маҳсулоти ширӣ', description: 'Name in Tajik' })
  // The default only lets an existing database add the column; the API always requires a name.
  @Column({ length: 120, default: '' })
  nameTg: string;

  @ApiProperty({ example: 'Молочные продукты', description: 'Name in Russian' })
  @Column({ length: 120 })
  nameRu: string;

  @ApiProperty({ example: 'Dairy', description: 'Name in English' })
  @Column({ length: 120 })
  nameEn: string;

  @ApiProperty({ example: 1, description: 'Display order, smaller comes first' })
  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @OneToMany('Product', (p: Product) => p.category)
  products: Relation<Product[]>;
}
