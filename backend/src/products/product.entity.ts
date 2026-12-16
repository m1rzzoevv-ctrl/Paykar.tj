import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, Index, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../common/base.entity.js';
import { Category } from '../categories/category.entity.js';

export enum ProductUnit {
  PIECE = 'pc',
  KILOGRAM = 'kg',
}

@Entity('products')
export class Product extends BaseEntity {
  @ApiProperty({ example: 'milk-nestle-1l', description: 'Unique product code' })
  @Column({ length: 80, unique: true })
  sku: string;

  @ApiProperty({ example: 'Sut 3.2%' })
  @Index()
  @Column({ length: 160 })
  name: string;

  @ApiPropertyOptional({ example: 'Nestle' })
  @Column({ length: 80, default: '' })
  brand: string;

  @ApiPropertyOptional({ example: '1 L', description: 'Pack size as printed on the label' })
  @Column({ length: 40, default: '' })
  size: string;

  @ApiProperty({ example: 14990, description: 'Price in UZS (so\'m), per piece or per kg' })
  @Column({ type: 'int' })
  price: number;

  @ApiPropertyOptional({ example: 16990, nullable: true, description: 'Old price before discount' })
  @Column({ type: 'int', nullable: true })
  oldPrice: number | null;

  @ApiProperty({ enum: ProductUnit, example: ProductUnit.PIECE })
  @Column({ type: 'enum', enum: ProductUnit, default: ProductUnit.PIECE })
  unit: ProductUnit;

  @ApiPropertyOptional({ example: 'https://example.com/milk.png', nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  imageUrl: string | null;

  @ApiProperty({ example: 50, description: 'How many are in stock' })
  @Column({ type: 'int', default: 0 })
  stock: number;

  @ApiProperty({ example: true, description: 'Hidden from the shop when false' })
  @Column({ default: true })
  isActive: boolean;

  @ApiProperty({ example: 1 })
  @Column()
  categoryId: number;

  @ApiPropertyOptional({ type: () => Category })
  @ManyToOne(() => Category, (c) => c.products, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'categoryId' })
  category: Relation<Category>;
}
