import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Order, OrderStatus } from '../orders/order.entity.js';

export class DashboardQueryDto {
  @ApiPropertyOptional({ example: 30, default: 30, description: 'Days for the sales chart' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days: number = 30;

  @ApiPropertyOptional({ example: 10, default: 10, description: 'Products with stock at or below this are "low"' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  lowStock: number = 10;
}

class TotalsDto {
  @ApiProperty({ example: 26 }) products: number;
  @ApiProperty({ example: 24 }) activeProducts: number;
  @ApiProperty({ example: 8 }) categories: number;
  @ApiProperty({ example: 120 }) customers: number;
  @ApiProperty({ example: 340 }) orders: number;
}

class RevenueDto {
  @ApiProperty({ example: 1250000, description: 'Delivered orders, UZS' }) delivered: number;
  @ApiProperty({ example: 380000, description: 'Not yet delivered, not cancelled' }) pending: number;
  @ApiProperty({ example: 95000, description: 'Orders placed today (not cancelled)' }) today: number;
  @ApiProperty({ example: 2100000, description: 'Orders placed this month (not cancelled)' }) thisMonth: number;
  @ApiProperty({ example: 36500, description: 'Average order (not cancelled)' }) averageOrder: number;
}

class StatusCountDto {
  @ApiProperty({ enum: OrderStatus }) status: OrderStatus;
  @ApiProperty({ example: 12 }) count: number;
}

class DaySalesDto {
  @ApiProperty({ example: '2026-12-16' }) date: string;
  @ApiProperty({ example: 5 }) orders: number;
  @ApiProperty({ example: 180000 }) revenue: number;
}

class TopProductDto {
  @ApiProperty({ example: 6, nullable: true }) productId: number | null;
  @ApiProperty({ example: 'Sut 3.2%' }) name: string;
  @ApiProperty({ example: 42 }) quantity: number;
  @ApiProperty({ example: 629580 }) revenue: number;
}

class LowStockDto {
  @ApiProperty({ example: 20 }) id: number;
  @ApiProperty({ example: 'halva-sunflower-350' }) sku: string;
  @ApiProperty({ example: 'Kungaboqar holvasi' }) name: string;
  @ApiProperty({ example: 3 }) stock: number;
}

export class DashboardDto {
  @ApiProperty({ type: TotalsDto }) totals: TotalsDto;
  @ApiProperty({ type: RevenueDto }) revenue: RevenueDto;
  @ApiProperty({ type: [StatusCountDto] }) ordersByStatus: StatusCountDto[];
  @ApiProperty({ type: [DaySalesDto], description: 'One row per day, oldest first, days without orders included' })
  salesByDay: DaySalesDto[];
  @ApiProperty({ type: [TopProductDto], description: 'Top 10 by quantity (not cancelled)' })
  topProducts: TopProductDto[];
  @ApiProperty({ type: [LowStockDto] }) lowStock: LowStockDto[];
  @ApiProperty({ type: [Order], description: 'Last 5 orders' }) recentOrders: Order[];
}
