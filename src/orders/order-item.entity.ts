import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import type { Order } from './order.entity.js';
import type { Product } from '../products/product.entity.js';

@Entity('order_items')
export class OrderItem {
  @ApiProperty({ example: 1 })
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  orderId: number;

  @ManyToOne('Order', (o: Order) => o.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order: Relation<Order>;

  @ApiProperty({ example: 3, nullable: true, description: 'Null if the product was later deleted' })
  @Column({ type: 'int', nullable: true })
  productId: number | null;

  @ManyToOne('Product', { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'productId' })
  product: Relation<Product> | null;

  @ApiProperty({ example: 'Sut 3.2%', description: 'Product name at the time of the order' })
  @Column({ length: 160 })
  productName: string;

  @ApiProperty({ example: 14990, description: 'Unit price at the time of the order' })
  @Column({ type: 'int' })
  price: number;

  @ApiProperty({ example: 3 })
  @Column({ type: 'int' })
  quantity: number;

  @ApiProperty({ example: 44970 })
  @Column({ type: 'int' })
  lineTotal: number;
}
