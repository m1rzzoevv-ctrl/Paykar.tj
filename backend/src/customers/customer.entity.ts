import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, OneToMany, type Relation } from 'typeorm';
import { BaseEntity } from '../common/base.entity.js';
import type { Order } from '../orders/order.entity.js';

@Entity('customers')
export class Customer extends BaseEntity {
  @ApiProperty({ example: 'Азиз Каримов' })
  @Column({ length: 120 })
  fullName: string;

  @ApiProperty({ example: '+992931234567', description: 'Unique phone number' })
  @Column({ length: 20, unique: true })
  phone: string;

  @ApiPropertyOptional({ example: 'aziz@example.com', nullable: true })
  @Column({ type: 'varchar', length: 160, nullable: true })
  email: string | null;

  @ApiPropertyOptional({ example: 'Душанбе, хиёбони Рӯдакӣ 25, хонаи 12', nullable: true })
  @Column({ type: 'varchar', length: 300, nullable: true })
  address: string | null;

  /** scrypt hash, never sent to clients. Empty for customers made at the till without an account. */
  @Column({ type: 'varchar', length: 200, nullable: true, select: false })
  passwordHash: string | null;

  @OneToMany('Order', (o: Order) => o.customer)
  orders: Relation<Order[]>;
}
