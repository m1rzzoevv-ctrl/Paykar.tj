import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { OrderStatus } from '../orders/order.entity.js';

/** Report days are the shop's days: a sale at 01:00 in Dushanbe belongs to that day. */
export const SHOP_TIME_ZONE = 'Asia/Dushanbe';
/** The longest period one report covers. */
export const MAX_REPORT_DAYS = 366;
/** The list of sales stops here; the totals still count every sale. */
export const MAX_REPORT_SALES = 500;

const DAY_MS = 86_400_000;
const num = (v: unknown) => Number(v ?? 0);

/** A YYYY-MM-DD day as UTC midnight, or null when there is no such day. */
export function parseDay(text: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === text ? d : null;
}

/** Throws a 400 that says what is wrong with the period. */
export function checkPeriod(from: string, to: string) {
  const a = parseDay(from);
  const b = parseDay(to);
  if (!a) throw new BadRequestException(`from is not a day: ${from}`);
  if (!b) throw new BadRequestException(`to is not a day: ${to}`);
  if (a > b) throw new BadRequestException('from must not be after to');
  if ((b.getTime() - a.getTime()) / DAY_MS + 1 > MAX_REPORT_DAYS) {
    throw new BadRequestException(`A report covers at most ${MAX_REPORT_DAYS} days`);
  }
}

/** Every day from [from] to [to], both included, as YYYY-MM-DD. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const end = parseDay(to)!.getTime();
  for (let t = parseDay(from)!.getTime(); t <= end; t += DAY_MS) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

@Injectable()
export class ReportsService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /**
   * Every order placed in the period, counted: from the shop, the app and the
   * admin panel alike. Cancelled orders are listed but not counted as sold.
   */
  async sales(from: string, to: string) {
    checkPeriod(from, to);
    const cancelled = `'${OrderStatus.CANCELLED}'`;
    const delivered = `'${OrderStatus.DELIVERED}'`;
    // $1 and $2 are days in shop time, $3 the shop's time zone.
    const inPeriod = `o."createdAt" >= ($1::date::timestamp AT TIME ZONE $3)
      AND o."createdAt" < (($2::date + 1)::timestamp AT TIME ZONE $3)`;
    const sold = `${inPeriod} AND o.status <> ${cancelled}`;
    const params = [from, to, SHOP_TIME_ZONE];

    const [totals, units, days, products, categories, sales] = await Promise.all([
      this.ds.query(
        `SELECT COUNT(*) FILTER (WHERE o.status <> ${cancelled}) AS orders,
           COALESCE(SUM(o.total) FILTER (WHERE o.status <> ${cancelled}), 0) AS revenue,
           COUNT(DISTINCT o."customerId") FILTER (WHERE o.status <> ${cancelled}) AS customers,
           COUNT(*) FILTER (WHERE o.status = ${delivered}) AS delivered,
           COALESCE(SUM(o.total) FILTER (WHERE o.status = ${delivered}), 0) AS "deliveredRevenue",
           COUNT(*) FILTER (WHERE o.status = ${cancelled}) AS cancelled,
           COALESCE(SUM(o.total) FILTER (WHERE o.status = ${cancelled}), 0) AS "cancelledRevenue",
           COUNT(*) AS "all"
         FROM orders o WHERE ${inPeriod}`,
        params,
      ),
      this.ds.query(
        `SELECT COALESCE(SUM(i.quantity), 0) AS items
         FROM order_items i JOIN orders o ON o.id = i."orderId" WHERE ${sold}`,
        params,
      ),
      this.ds.query(
        `WITH o AS (SELECT o.* FROM orders o WHERE ${sold}),
              q AS (SELECT i."orderId", SUM(i.quantity) AS units FROM order_items i JOIN o ON o.id = i."orderId" GROUP BY 1)
         SELECT to_char(o."createdAt" AT TIME ZONE $3, 'YYYY-MM-DD') AS date,
           COUNT(*) AS orders, SUM(o.total) AS revenue, COALESCE(SUM(q.units), 0) AS items
         FROM o LEFT JOIN q ON q."orderId" = o.id GROUP BY 1`,
        params,
      ),
      // A deleted product keeps its name on the order: count those by name.
      this.ds.query(
        `SELECT i."productId" AS "productId", MAX(i."productName") AS name,
           SUM(i.quantity) AS quantity, SUM(i."lineTotal") AS revenue
         FROM order_items i JOIN orders o ON o.id = i."orderId" WHERE ${sold}
         GROUP BY i."productId", CASE WHEN i."productId" IS NULL THEN i."productName" END
         ORDER BY revenue DESC, quantity DESC LIMIT 300`,
        params,
      ),
      this.ds.query(
        `SELECT c.id AS "categoryId", COALESCE(NULLIF(c."nameTg", ''), c."nameRu") AS name,
           SUM(i.quantity) AS quantity, SUM(i."lineTotal") AS revenue
         FROM order_items i JOIN orders o ON o.id = i."orderId"
         LEFT JOIN products p ON p.id = i."productId"
         LEFT JOIN categories c ON c.id = p."categoryId"
         WHERE ${sold} GROUP BY c.id ORDER BY revenue DESC`,
        params,
      ),
      this.ds.query(
        `SELECT o.id, o."createdAt", o."customerId", cu."fullName" AS "customerName", cu.phone, o.total, o.status,
           COALESCE((SELECT SUM(i.quantity) FROM order_items i WHERE i."orderId" = o.id), 0) AS items
         FROM orders o LEFT JOIN customers cu ON cu.id = o."customerId"
         WHERE ${inPeriod} ORDER BY o."createdAt" DESC, o.id DESC LIMIT ${MAX_REPORT_SALES}`,
        params,
      ),
    ]);

    const t = totals[0] ?? {};
    const orders = num(t.orders);
    const revenue = num(t.revenue);
    const byDay = new Map<string, Record<string, unknown>>(days.map((r: { date: string }) => [r.date, r]));
    return {
      from,
      to,
      timeZone: SHOP_TIME_ZONE,
      totals: {
        orders,
        revenue,
        items: num(units[0]?.items),
        average: orders ? Math.round(revenue / orders) : 0,
        customers: num(t.customers),
        delivered: num(t.delivered),
        deliveredRevenue: num(t.deliveredRevenue),
        cancelled: num(t.cancelled),
        cancelledRevenue: num(t.cancelledRevenue),
      },
      days: daysBetween(from, to).map((date) => {
        const r = byDay.get(date);
        return { date, orders: num(r?.orders), items: num(r?.items), revenue: num(r?.revenue) };
      }),
      products: products.map((r: Record<string, unknown>) => ({
        productId: r.productId === null ? null : num(r.productId),
        name: String(r.name),
        quantity: num(r.quantity),
        revenue: num(r.revenue),
      })),
      categories: categories.map((r: Record<string, unknown>) => ({
        categoryId: r.categoryId === null ? null : num(r.categoryId),
        name: r.name === null ? null : String(r.name),
        quantity: num(r.quantity),
        revenue: num(r.revenue),
      })),
      sales: sales.map((r: Record<string, unknown>) => ({
        id: num(r.id),
        createdAt: new Date(r.createdAt as string),
        customerId: num(r.customerId),
        customerName: (r.customerName as string | null) ?? null,
        phone: (r.phone as string | null) ?? null,
        items: num(r.items),
        total: num(r.total),
        status: r.status as OrderStatus,
      })),
      salesCount: num(t.all),
    };
  }
}
