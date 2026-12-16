import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PageMetaDto } from '../common/pagination.js';
import { Admin, AdminRole } from './admin.entity.js';

export class CreateAdminDto {
  @ApiProperty({ example: 'manager1', description: '3-50 characters: a-z, 0-9, _ . -' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @Matches(/^[a-z0-9_.-]{3,50}$/, { message: 'username must be 3-50 chars of a-z, 0-9, _ . -' })
  username: string;

  @ApiProperty({ example: 'strong-password-1', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  password: string;

  @ApiProperty({ example: 'Dilshod Rahimov' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName: string;

  @ApiPropertyOptional({ enum: AdminRole, default: AdminRole.ADMIN })
  @IsOptional()
  @IsEnum(AdminRole)
  role?: AdminRole;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateAdminDto extends PartialType(OmitType(CreateAdminDto, ['username'] as const)) {}

export class AdminListDto {
  @ApiProperty({ type: [Admin] })
  data: Admin[];

  @ApiProperty({ type: PageMetaDto })
  meta: PageMetaDto;
}
