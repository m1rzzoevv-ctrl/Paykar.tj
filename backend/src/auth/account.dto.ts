import { ApiProperty, OmitType, PartialType } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { CreateCustomerDto } from '../customers/customers.dto.js';
import { Customer } from '../customers/customer.entity.js';
import { CreateOrderDto } from '../orders/orders.dto.js';

export class RegisterDto extends CreateCustomerDto {
  @ApiProperty({ example: 'my-strong-password', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  password: string;
}

export class CustomerLoginDto {
  @ApiProperty({ example: '+992931234567' })
  @Matches(/^\+?[0-9]{9,15}$/, { message: 'phone must be 9-15 digits, may start with +' })
  phone: string;

  @ApiProperty({ example: 'my-strong-password' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  password: string;
}

export class CustomerAuthResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'Send as: Authorization: Bearer <token>' })
  accessToken: string;

  @ApiProperty({ example: '7d', description: 'How long the token works' })
  expiresIn: string;

  @ApiProperty({ type: Customer })
  customer: Customer;
}

export class UpdateMeDto extends PartialType(CreateCustomerDto) {}

export class PlaceMyOrderDto extends OmitType(CreateOrderDto, ['customerId'] as const) {}
