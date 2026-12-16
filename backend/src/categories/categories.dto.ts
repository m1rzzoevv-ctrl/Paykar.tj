import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
import { PageMetaDto } from '../common/pagination.js';
import { Category } from './category.entity.js';

export class CreateCategoryDto {
  @ApiProperty({ example: 'dairy', description: 'Lowercase letters, digits and dashes' })
  @Matches(/^[a-z0-9-]+$/, { message: 'slug may contain only a-z, 0-9 and -' })
  @MaxLength(60)
  slug: string;

  @ApiProperty({ example: 'Sut mahsulotlari' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nameUz: string;

  @ApiProperty({ example: 'Молочные продукты' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nameRu: string;

  @ApiProperty({ example: 'Dairy' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nameEn: string;

  @ApiPropertyOptional({ example: 1, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}

export class CategoryWithCountDto extends Category {
  @ApiProperty({ example: 12, description: 'Number of products in this category' })
  productCount: number;
}

export class CategoryListDto {
  @ApiProperty({ type: [CategoryWithCountDto] })
  data: CategoryWithCountDto[];

  @ApiProperty({ type: PageMetaDto })
  meta: PageMetaDto;
}
