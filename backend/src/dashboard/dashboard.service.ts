import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, LessThanOrEqual } from 'typeorm';
import { Category } from '../categories/category.entity.js';
import { Customer } from '../customers/customer.entity.js';
import { OrderItem } from '../orders/order-item.entity.js';
import { Order, OrderStatus } from '../orders/order.entity.js';
import { Product } from '../products/product.entity.js';

const num = (v: unknown) => Number(v ?? 0);

/** Fills days without orders with zeros, oldest first. */
export function fillDays(rows: { date: string; orders: number; revenue: number }[], days: number, today = new Date()) {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const out: { date: string; orders: number; revenue: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
    const date = d.toISOString().slice(0, 10);
    out.push(byDate.get(date) ?? { date, orders: 0, revenue: 0 });
  }
  return out;
}

@Injectable()
export class DashboardService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async get(days: number, lowStock: number) {
    const orders = this.ds.getRepository(Order);
    const notCancelled = `o.status <> '${OrderStatus.CANCELLED}'`;

    const [products, activeProducts, categories, customers, orderCount] = await Promise.all([
      this.ds.getRepository(Product).count(),
      this.ds.getRepository(Product).countBy({ isActive: true }),
      this.ds.getRepository(Category).count(),
      this.ds.getRepository(Customer).count(),
      orders.count(),
    ]);

    const money = await orders
      .createQueryBuilder('o')
      .select(`COALESCE(SUM(o.total) FILTER (WHERE o.status = '${OrderStatus.DELIVERED}'), 0)`, 'delivered')
      .addSelect(
        `COALESCE(SUM(o.total) FILTER (WHERE o.status NOT IN ('${OrderStatus.DELIVERED}','${OrderStatus.CANCELLED}')), 0)`,
        'pending',
      )
      .addSelect(`COALESCE(SUM(o.total) FILTER (WHERE ${notCancelled} AND o.createdAt >= date_trunc('day', now())), 0)`, 'today')
      .addSelect(`COALESCE(SUM(o.total) FILTER (WHERE ${notCancelled} AND o.createdAt >= date_trunc('month', now())), 0)`, 'month')
      .addSelect(`COALESCE(ROUND(AVG(o.total) FILTER (WHERE ${notCancelled})), 0)`, 'avg')
      .getRawOne();

    const statusRows = await orders
      .createQueryBuilder('o')
      .select('o.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('o.status')
      .getRawMany();
    const statusCount = new Map(statusRows.map((r) => [r.status, num(r.count)]));

    const dayRows = await orders
      .createQueryBuilder('o')
      .select(`to_char(date_trunc('day', o.createdAt AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`, 'date')
      .addSelect('COUNT(*)', 'orders')
      .addSelect('SUM(o.total)', 'revenue')
      .where(notCancelled)
      .andWhere(`o.createdAt >= (date_trunc('day', now() AT TIME ZONE 'UTC') - make_interval(days => :d)) AT TIME ZONE 'UTC'`, {
        d: days - 1,
      })
      .groupBy('1')
      .getRawMany();

    const top = await this.ds
      .getRepository(OrderItem)
      .createQueryBuilder('i')
      .innerJoin('i.order', 'o')
      .select('i.productId', 'productId')
      .addSelect('MAX(i.productName)', 'name')
      .addSelect('SUM(i.quantity)', 'quantity')
      .addSelect('SUM(i.lineTotal)', 'revenue')
      .where(notCancelled)
      .groupBy('i.productId')
      .orderBy('quantity', 'DESC')
      .limit(10)
      .getRawMany();

    const low = await this.ds.getRepository(Product).find({
      select: { id: true, sku: true, name: true, stock: true },
      where: { isActive: true, stock: LessThanOrEqual(lowStock) },
      order: { stock: 'ASC', id: 'ASC' },
      take: 50,
    });

    const recentOrders = await orders.find({ relations: { customer: true, items: true }, order: { id: 'DESC' }, take: 5 });

    return {
      totals: { products, activeProducts, categories, customers, orders: orderCount },
      revenue: {
        delivered: num(money.delivered),
        pending: num(money.pending),
        today: num(money.today),
        thisMonth: num(money.month),
        averageOrder: num(money.avg),
      },
      ordersByStatus: Object.values(OrderStatus).map((status) => ({ status, count: statusCount.get(status) ?? 0 })),
      salesByDay: fillDays(
        dayRows.map((r) => ({ date: r.date, orders: num(r.orders), revenue: num(r.revenue) })),
        days,
      ),
      topProducts: top.map((r) => ({
        productId: r.productId === null ? null : num(r.productId),
        name: r.name,
        quantity: num(r.quantity),
        revenue: num(r.revenue),
      })),
      lowStock: low,
      recentOrders,
    };
  }
}
