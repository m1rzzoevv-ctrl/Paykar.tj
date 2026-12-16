import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PageMetaDto, PaginationQueryDto } from '../common/pagination.js';
import { Customer } from './customer.entity.js';

export class CreateCustomerDto {
  @ApiProperty({ example: 'Aziz Karimov' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName: string;

  @ApiProperty({ example: '+998901234567', description: 'Phone with country code' })
  @Matches(/^\+?[0-9]{9,15}$/, { message: 'phone must be 9-15 digits, may start with +' })
  phone: string;

  @ApiPropertyOptional({ example: 'aziz@example.com', nullable: true })
  @IsOptional()
  @IsEmail()
  @MaxLength(160)
  email?: string | null;

  @ApiPropertyOptional({ example: 'Toshkent, Chilonzor 5-kvartal, 12-uy', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string | null;
}

export class UpdateCustomerDto extends PartialType(CreateCustomerDto) {}

export class CustomerQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'aziz', description: 'Search in name, phone and email' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class CustomerListDto {
  @ApiProperty({ type: [Customer] })
  data: Customer[];

  @ApiProperty({ type: PageMetaDto })
  meta: PageMetaDto;
}
