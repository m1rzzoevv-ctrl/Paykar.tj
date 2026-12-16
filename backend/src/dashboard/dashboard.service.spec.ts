import { fillDays } from './dashboard.service.js';

describe('fillDays', () => {
  it('returns one row per day, oldest first, with zeros for empty days', () => {
    const rows = fillDays([{ date: '2026-12-15', orders: 2, revenue: 5000 }], 3, new Date('2026-12-16T12:00:00Z'));
    expect(rows).toEqual([
      { date: '2026-12-14', orders: 0, revenue: 0 },
      { date: '2026-12-15', orders: 2, revenue: 5000 },
      { date: '2026-12-16', orders: 0, revenue: 0 },
    ]);
  });
});
