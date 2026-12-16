import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { PageMetaDto, PaginationQueryDto } from '../common/pagination.js';
import { Product, ProductUnit } from './product.entity.js';

const toBool = ({ value }: { value: unknown }) =>
  value === true || value === 'true' || value === '1' ? true : value === false || value === 'false' || value === '0' ? false : value;

export class CreateProductDto {
  @ApiProperty({ example: 'milk-nestle-1l' })
  @Matches(/^[a-z0-9-]+$/, { message: 'sku may contain only a-z, 0-9 and -' })
  @MaxLength(80)
  sku: string;

  @ApiProperty({ example: 'Sut 3.2%' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name: string;

  @ApiPropertyOptional({ example: 'Nestle' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  brand?: string;

  @ApiPropertyOptional({ example: '1 L' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  size?: string;

  @ApiProperty({ example: 14990, description: 'Price in UZS' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  price: number;

  @ApiPropertyOptional({ example: 16990, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  oldPrice?: number | null;

  @ApiPropertyOptional({ enum: ProductUnit, default: ProductUnit.PIECE })
  @IsOptional()
  @IsEnum(ProductUnit)
  unit?: ProductUnit;

  @ApiPropertyOptional({ example: 'https://example.com/milk.png', nullable: true })
  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  imageUrl?: string | null;

  @ApiPropertyOptional({ example: 50, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock?: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ example: 1, description: 'Category id' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId: number;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}

export class StockChangeDto {
  @ApiProperty({ example: 10, description: 'Positive adds to stock, negative takes away' })
  @Type(() => Number)
  @IsInt()
  delta: number;
}

export const PRODUCT_SORTS = ['newest', 'price_asc', 'price_desc', 'name'] as const;

export class ProductQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'sut', description: 'Search in name and brand' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  categoryId?: number;

  @ApiPropertyOptional({ example: 'dairy', description: 'Category slug, instead of categoryId' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ example: 5000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({ example: 50000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({ example: true, description: 'Only products that have an old price' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  onSale?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Only products with stock > 0' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  inStock?: boolean;

  @ApiPropertyOptional({ example: false, description: 'Include hidden products (default false)' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeInactive?: boolean;

  @ApiPropertyOptional({ enum: PRODUCT_SORTS, default: 'newest' })
  @IsOptional()
  @IsIn(PRODUCT_SORTS)
  sort?: (typeof PRODUCT_SORTS)[number];
}

export class ProductListDto {
  @ApiProperty({ type: [Product] })
  data: Product[];

  @ApiProperty({ type: PageMetaDto })
  meta: PageMetaDto;
}
