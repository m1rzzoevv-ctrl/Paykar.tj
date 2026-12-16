import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { BaseEntity } from '../common/base.entity.js';
import { Customer } from '../customers/customer.entity.js';
import { OrderItem } from './order-item.entity.js';

export enum OrderStatus {
  NEW = 'new',
  CONFIRMED = 'confirmed',
  DELIVERING = 'delivering',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled',
}

@Entity('orders')
export class Order extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Column()
  customerId: number;

  @ApiPropertyOptional({ type: () => Customer })
  @ManyToOne(() => Customer, (c) => c.orders, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'customerId' })
  customer: Relation<Customer>;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.NEW })
  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.NEW })
  status: OrderStatus;

  @ApiProperty({ example: 44970, description: 'Sum of all items in UZS' })
  @Column({ type: 'int' })
  total: number;

  @ApiProperty({ example: 'Toshkent, Chilonzor 5-kvartal, 12-uy' })
  @Column({ length: 300 })
  deliveryAddress: string;

  @ApiPropertyOptional({ example: 'Call before coming', nullable: true })
  @Column({ type: 'varchar', length: 500, nullable: true })
  note: string | null;

  @ApiProperty({ type: () => [OrderItem] })
  @OneToMany(() => OrderItem, (i) => i.order, { cascade: true })
  items: Relation<OrderItem[]>;
}
