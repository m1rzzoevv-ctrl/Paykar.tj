import type { Order } from '../orders/order.entity.js';
import { orderMessage, somoni, TelegramService } from './telegram.service.js';

const order = {
  id: 42,
  customerId: 3,
  total: 2300 * 3,
  deliveryAddress: 'Душанбе, Рӯдакӣ 5',
  note: 'Занг занед <тез>',
  customer: { fullName: 'Ali & Co', phone: '+992900000000' },
  items: [{ productName: 'Карам', quantity: 3, price: 2300, lineTotal: 6900 }],
} as unknown as Order;

describe('Telegram order message', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('turns UZS into somoni like the website', () => {
    expect(somoni(2300)).toBe('2,00');
    expect(somoni(1150 * 1234)).toBe('1 234,00');
  });

  it('lists the order and escapes HTML', () => {
    const text = orderMessage(order);
    expect(text).toContain('#42');
    expect(text).toContain('Карам — 3 × 2,00 = <b>6,00</b>');
    expect(text).toContain('6,00 сомонӣ');
    expect(text).toContain('Ali &amp; Co, +992900000000');
    expect(text).toContain('&lt;тез&gt;');
  });

  it('sends nothing when not set up', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '');
    new TelegramService().newOrder(order);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends to every chat and reports a failed one', async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '1:abc');
    vi.stubEnv('TELEGRAM_CHAT_IDS', '111, 222');
    const fetch = vi.fn(async (_url: string, init: { body: string }) => {
      const ok = JSON.parse(init.body).chat_id === '111';
      return { status: ok ? 200 : 400, json: async () => (ok ? { ok, result: {} } : { ok, description: 'chat not found' }) };
    });
    vi.stubGlobal('fetch', fetch);
    const r = await new TelegramService().send('hi');
    expect(r).toEqual({ sent: 1, errors: ['222: chat not found'] });
    expect(fetch.mock.calls[0][0]).toBe('https://api.telegram.org/bot1:abc/sendMessage');
  });
});
