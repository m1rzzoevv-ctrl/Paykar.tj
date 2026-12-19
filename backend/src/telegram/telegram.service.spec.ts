import { type Admin, AdminRole } from '../admins/admin.entity.js';
import type { Order } from '../orders/order.entity.js';
import { TelegramError } from './telegram.client.js';
import { TelegramService } from './telegram.service.js';

type Call = { method: string; body: any };

/** Admins in memory, answering the few queries the service makes. */
function fakeAdmins(rows: Partial<Admin>[]) {
  return {
    rows,
    findOne: vi.fn(async ({ where }: any) => rows.find((a) => a.id === where.id) ?? null),
    findOneBy: vi.fn(async (w: any) => rows.find((a) => a.id === w.id && a.role === w.role && a.isActive === w.isActive) ?? null),
    find: vi.fn(async ({ where }: any) => rows.filter((a) => a.role === where.role && a.isActive && a.telegramChatId)),
    update: vi.fn(async (by: any, patch: Partial<Admin>) => {
      for (const a of rows) if (typeof by === 'number' ? a.id === by : a.telegramChatId === by.telegramChatId) Object.assign(a, patch);
    }),
  };
}

/** Telegram in memory: `inbox` is what people write to the bot, `sent` what the bot sends. */
function fakeTelegram(fail: (c: Call, n: number) => TelegramError | undefined = () => undefined) {
  const inbox: any[] = [];
  const sent: any[] = [];
  let n = 0;
  return {
    configured: true,
    inbox,
    sent,
    call: vi.fn(async (method: string, body: any = {}) => {
      if (method === 'getMe') return { username: 'shop_bot' };
      if (method === 'getUpdates') {
        await new Promise((r) => setTimeout(r, 1));
        return inbox.splice(0).map((message, i) => ({ update_id: 100 + i, message }));
      }
      const error = fail({ method, body }, ++n);
      if (error) throw error;
      sent.push(body);
    }),
  };
}

const boss = (id: number, chat: string | null = null): Partial<Admin> => ({
  id, username: `boss${id}`, role: AdminRole.SUPER_ADMIN, isActive: true, telegramChatId: chat, telegramName: chat && `@boss${id}`,
});
const start = (code: string, chat: object = { id: 555, type: 'private' }) => ({ text: `/start ${code}`, chat, from: { username: 'aziz' } });
const codeOf = (url: string) => new URL(url).searchParams.get('start')!;
const order = {
  id: 12, total: 1250, customerId: 3, deliveryAddress: 'Душанбе, Рӯдакӣ 25', note: null,
  customer: { fullName: '<b>Далер</b> & Ко', phone: '+992931234567' },
  items: [{ productName: 'Шир 3,2%', quantity: 2, lineTotal: 22 }],
} as unknown as Order;

function setup(rows: Partial<Admin>[], telegram = fakeTelegram()) {
  const admins = fakeAdmins(rows);
  const service = new TelegramService(admins as any, telegram as any);
  const pauses: number[] = [];
  (service as any).pause = async (ms: number) => void pauses.push(ms);
  for (const level of ['log', 'warn', 'error']) (service as any).log[level] = vi.fn();
  return { admins, service, telegram, pauses, log: (service as any).log };
}

describe('TelegramService', () => {
  const open: TelegramService[] = [];
  const make = (...args: Parameters<typeof setup>) => {
    const s = setup(...args);
    open.push(s.service);
    return s;
  };
  afterEach(() => open.splice(0).forEach((s) => s.onModuleDestroy()));

  it('connects the super admin who opened the link, once', async () => {
    const { service, telegram, admins } = make([boss(1), boss(2)]);
    const { url, expiresAt } = await service.createLink(1);
    expect(url).toMatch(/^https:\/\/t\.me\/shop_bot\?start=[\w-]{22}$/);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(await service.status(1)).toEqual({ configured: true, connected: false, account: null });

    telegram.inbox.push(start(codeOf(url)));
    await vi.waitFor(() => expect(telegram.sent).toHaveLength(1));
    expect(await service.status(1)).toEqual({ configured: true, connected: true, account: '@aziz' });
    expect(admins.rows[1].telegramChatId).toBeNull();

    // The same link again, from a stranger who saw it.
    await service.createLink(2);
    telegram.inbox.push(start(codeOf(url), { id: 999, type: 'private' }));
    await vi.waitFor(() => expect(telegram.inbox).toHaveLength(0));
    expect(admins.rows.map((a) => a.telegramChatId)).toEqual(['555', null]);
  });

  it('ignores strangers, groups and people who are no longer super admins', async () => {
    const { service, telegram, admins } = make([boss(1)]);
    const code = codeOf((await service.createLink(1)).url);
    telegram.inbox.push({ text: '/start', chat: { id: 1, type: 'private' } }, start('guess'), start(code, { id: -5, type: 'group' }), {
      chat: { id: 2, type: 'private' },
    });
    await vi.waitFor(() => expect(telegram.inbox).toHaveLength(0));
    admins.rows[0].role = AdminRole.MANAGER;
    telegram.inbox.push(start(code));
    await vi.waitFor(() => expect(admins.findOneBy).toHaveBeenCalled());
    expect(admins.update).not.toHaveBeenCalled();
    expect(telegram.sent).toEqual([]);
  });

  it('stops reading the bot when nobody is connecting', async () => {
    const { service, telegram } = make([boss(1)]);
    const { url } = await service.createLink(1);
    telegram.inbox.push(start(codeOf(url)));
    await vi.waitFor(() => expect((service as any).listening).toBe(false));
    const reads = telegram.call.mock.calls.length;
    await new Promise((r) => setTimeout(r, 30));
    expect(telegram.call.mock.calls.length).toBe(reads);
    expect(telegram.call).toHaveBeenLastCalledWith('getUpdates', { offset: 101, timeout: 0 }, expect.anything());
  });

  it('sends a new order to every connected super admin, once per chat', async () => {
    const { service, telegram } = make([
      boss(1, '10'), boss(2, '20'), boss(3, '20'), boss(4),
      { ...boss(5, '50'), role: AdminRole.MANAGER }, { ...boss(6, '60'), isActive: false },
    ]);
    service.orderPlaced(order);
    await vi.waitFor(() => expect(telegram.sent).toHaveLength(2));
    expect(telegram.sent.map((m) => m.chat_id).sort()).toEqual(['10', '20']);
    const { text, parse_mode } = telegram.sent[0];
    expect(parse_mode).toBe('HTML');
    expect(text).toContain('Фармоиши нав №12');
    expect(text).toContain('👤 &lt;b&gt;Далер&lt;/b&gt; &amp; Ко');
    expect(text).toContain('• Шир 3,2% × 2 = 22');
    expect(text).toContain('Ҳамагӣ: 1\u202f250 сомонӣ');
    expect(text).not.toContain('💬');
  });

  it('tries again while Telegram is busy, as long as it asks', async () => {
    const errors = [new TelegramError(0, 'ETIMEDOUT'), new TelegramError(429, 'Too Many Requests', 30)];
    const { service, telegram, pauses } = make([boss(1, '10')], fakeTelegram((_, n) => errors[n - 1]));
    service.orderPlaced(order);
    await vi.waitFor(() => expect(telegram.sent).toHaveLength(1));
    expect(pauses).toEqual([2_000, 30_000]);
  });

  it('gives up after four tries and never throws into the order', async () => {
    const { service, telegram, log } = make([boss(1, '10')], fakeTelegram(() => new TelegramError(502, 'Bad Gateway')));
    expect(service.orderPlaced(order)).toBeUndefined();
    await vi.waitFor(() => expect(log.error).toHaveBeenCalledWith('sendMessage: Bad Gateway'));
    expect(telegram.call).toHaveBeenCalledTimes(4);

    const broken = make([]);
    broken.admins.find.mockRejectedValue(new Error('db is down'));
    expect(() => broken.service.orderPlaced(order)).not.toThrow();
    expect(() => broken.service.orderPlaced({ id: 1 } as Order)).not.toThrow();
    await vi.waitFor(() => expect(broken.log.error).toHaveBeenCalledTimes(2));
  });

  it('forgets a chat that blocked the bot', async () => {
    const { service, admins } = make([boss(1, '10')], fakeTelegram(() => new TelegramError(403, 'Forbidden: bot was blocked by the user')));
    service.orderPlaced(order);
    await vi.waitFor(() => expect(admins.rows[0].telegramChatId).toBeNull());
    await expect(service.sendTest(1)).rejects.toThrow('Telegram is not connected');
  });

  it('explains what is wrong', async () => {
    const off = make([boss(1)]);
    off.telegram.configured = false;
    await expect(off.service.createLink(1)).rejects.toThrow('TELEGRAM_BOT_TOKEN is not set on the server');
    off.service.orderPlaced(order);
    expect(off.admins.find).not.toHaveBeenCalled();

    const bad = make([boss(1)]);
    bad.telegram.call.mockRejectedValueOnce(new TelegramError(401, 'Unauthorized'));
    await expect(bad.service.createLink(1)).rejects.toThrow('Telegram does not accept the bot token');
    bad.telegram.call.mockRejectedValueOnce(new TelegramError(0, 'ETIMEDOUT'));
    await expect(bad.service.createLink(1)).rejects.toThrow('Telegram does not answer');
  });
});
