import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { OrderStatus } from '../orders/order.entity.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class SalesReportQueryDto {
  @ApiProperty({ example: '2026-12-01', description: 'First day, shop time (Asia/Dushanbe)' })
  @Matches(DAY, { message: 'from must be a day: YYYY-MM-DD' })
  from: string;

  @ApiProperty({ example: '2026-12-21', description: 'Last day, included. At most 366 days after from' })
  @Matches(DAY, { message: 'to must be a day: YYYY-MM-DD' })
  to: string;
}

class SalesTotalsDto {
  @ApiProperty({ example: 42, description: 'Orders placed in the period, not cancelled' }) orders: number;
  @ApiProperty({ example: 15800, description: 'Their sum, TJS' }) revenue: number;
  @ApiProperty({ example: 230, description: 'Units sold' }) items: number;
  @ApiProperty({ example: 376, description: 'Average order, TJS' }) average: number;
  @ApiProperty({ example: 31, description: 'Different customers who bought' }) customers: number;
  @ApiProperty({ example: 35, description: 'Of the orders, delivered' }) delivered: number;
  @ApiProperty({ example: 13100, description: 'Delivered, TJS' }) deliveredRevenue: number;
  @ApiProperty({ example: 3, description: 'Cancelled in the period, not counted above' }) cancelled: number;
  @ApiProperty({ example: 950, description: 'Cancelled, TJS' }) cancelledRevenue: number;
}

class SalesDayDto {
  @ApiProperty({ example: '2026-12-20', description: 'Day in shop time' }) date: string;
  @ApiProperty({ example: 6 }) orders: number;
  @ApiProperty({ example: 31, description: 'Units sold' }) items: number;
  @ApiProperty({ example: 2140, description: 'TJS' }) revenue: number;
}

class SalesProductDto {
  @ApiProperty({ example: 12, nullable: true, description: 'Null when the product was deleted' })
  productId: number | null;
  @ApiProperty({ example: 'Шир 3,2% 1 л', description: 'Name on the orders' }) name: string;
  @ApiProperty({ example: 40, description: 'Units sold' }) quantity: number;
  @ApiProperty({ example: 520, description: 'TJS' }) revenue: number;
}

class SalesCategoryDto {
  @ApiProperty({ example: 2, nullable: true, description: 'Null for deleted products' }) categoryId: number | null;
  @ApiProperty({ example: 'Маҳсулоти ширӣ', nullable: true }) name: string | null;
  @ApiProperty({ example: 95, description: 'Units sold' }) quantity: number;
  @ApiProperty({ example: 1480, description: 'TJS' }) revenue: number;
}

class SaleDto {
  @ApiProperty({ example: 57 }) id: number;
  @ApiProperty({ example: '2026-12-20T09:05:00.000Z' }) createdAt: Date;
  @ApiProperty({ example: 3 }) customerId: number;
  @ApiProperty({ example: 'Фирӯза Раҳимова', nullable: true }) customerName: string | null;
  @ApiProperty({ example: '+992931112233', nullable: true }) phone: string | null;
  @ApiProperty({ example: 4, description: 'Units in the order' }) items: number;
  @ApiProperty({ example: 132, description: 'TJS' }) total: number;
  // Named, so generated clients reuse their OrderStatus instead of a new enum.
  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' }) status: OrderStatus;
}

export class SalesReportDto {
  @ApiProperty({ example: '2026-12-01' }) from: string;
  @ApiProperty({ example: '2026-12-21' }) to: string;
  @ApiProperty({ example: 'Asia/Dushanbe', description: 'Days are counted in this time zone' }) timeZone: string;
  @ApiProperty({ type: SalesTotalsDto }) totals: SalesTotalsDto;
  @ApiProperty({ type: [SalesDayDto], description: 'Every day of the period, oldest first' }) days: SalesDayDto[];
  @ApiProperty({ type: [SalesProductDto], description: 'Sold products, best first (up to 300)' })
  products: SalesProductDto[];
  @ApiProperty({ type: [SalesCategoryDto], description: 'Sold by category, best first' }) categories: SalesCategoryDto[];
  @ApiProperty({ type: [SaleDto], description: 'Orders of the period, newest first (up to 500), cancelled too' })
  sales: SaleDto[];
  @ApiProperty({ example: 45, description: 'All orders of the period, cancelled too' }) salesCount: number;
}
