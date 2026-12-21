import { BadRequestException } from '@nestjs/common';
import { checkPeriod, daysBetween, parseDay, ReportsService } from './reports.service.js';

describe('report periods', () => {
  it('reads real days only', () => {
    expect(parseDay('2026-12-21')?.toISOString()).toBe('2026-12-21T00:00:00.000Z');
    expect(parseDay('2026-02-31')).toBeNull();
    expect(parseDay('21.12.2026')).toBeNull();
  });

  it('lists every day, both ends included, across a new year', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(daysBetween('2026-12-21', '2026-12-21')).toEqual(['2026-12-21']);
  });

  it('refuses a backwards or too long period', () => {
    expect(() => checkPeriod('2026-12-21', '2026-12-20')).toThrow(BadRequestException);
    expect(() => checkPeriod('2025-01-01', '2026-12-31')).toThrow(/366/);
    expect(() => checkPeriod('2026-02-30', '2026-03-01')).toThrow(/not a day/);
    expect(() => checkPeriod('2026-01-01', '2026-12-31')).not.toThrow();
  });
});

describe('ReportsService.sales', () => {
  it('counts the sales in shop time and fills days without sales', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([
        {
          orders: '2',
          revenue: '150',
          customers: '2',
          delivered: '1',
          deliveredRevenue: '100',
          cancelled: '1',
          cancelledRevenue: '30',
          all: '3',
        },
      ])
      .mockResolvedValueOnce([{ items: '5' }])
      .mockResolvedValueOnce([{ date: '2026-12-20', orders: '2', revenue: '150', items: '5' }])
      .mockResolvedValueOnce([
        { productId: 4, name: 'Шир 3,2% 1 л', quantity: '3', revenue: '90' },
        { productId: null, name: 'Нони кӯҳна', quantity: '2', revenue: '60' },
      ])
      .mockResolvedValueOnce([{ categoryId: null, name: null, quantity: '2', revenue: '60' }])
      .mockResolvedValueOnce([
        {
          id: 9,
          createdAt: '2026-12-20T10:00:00.000Z',
          customerId: 3,
          customerName: 'Далер Назаров',
          phone: '+992918887766',
          total: 100,
          status: 'delivered',
          items: '3',
        },
      ]);

    const report = await new ReportsService({ query } as never).sales('2026-12-19', '2026-12-21');

    expect(report.totals).toEqual({
      orders: 2,
      revenue: 150,
      items: 5,
      average: 75,
      customers: 2,
      delivered: 1,
      deliveredRevenue: 100,
      cancelled: 1,
      cancelledRevenue: 30,
    });
    expect(report.days).toEqual([
      { date: '2026-12-19', orders: 0, items: 0, revenue: 0 },
      { date: '2026-12-20', orders: 2, items: 5, revenue: 150 },
      { date: '2026-12-21', orders: 0, items: 0, revenue: 0 },
    ]);
    expect(report.products[1]).toEqual({ productId: null, name: 'Нони кӯҳна', quantity: 2, revenue: 60 });
    expect(report.categories[0]).toEqual({ categoryId: null, name: null, quantity: 2, revenue: 60 });
    expect(report.sales[0]).toMatchObject({ id: 9, items: 3, total: 100, customerName: 'Далер Назаров' });
    expect(report.salesCount).toBe(3);
    // Every query gets the period and the shop's time zone.
    for (const call of query.mock.calls) expect(call[1]).toEqual(['2026-12-19', '2026-12-21', 'Asia/Dushanbe']);
  });

  it('checks the period before asking the database', async () => {
    const query = vi.fn();
    await expect(new ReportsService({ query } as never).sales('2026-12-21', '2026-12-01')).rejects.toThrow(
      BadRequestException,
    );
    expect(query).not.toHaveBeenCalled();
  });
});
