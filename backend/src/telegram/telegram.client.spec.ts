import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { orderMessage } from './order-message.js';
import { TelegramClient, TelegramError } from './telegram.client.js';

describe('TelegramClient', () => {
  const env = { ...process.env };
  let server: Server;
  let seen: { url?: string; body: string }[];
  let reply: (send: (status: number, body: string) => void) => void;

  beforeEach(async () => {
    seen = [];
    reply = (send) => send(200, JSON.stringify({ ok: true, result: { username: 'shop_bot' } }));
    server = createServer((req, res) => {
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        seen.push({ url: req.url, body });
        reply((status, text) => res.writeHead(status).end(text));
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    process.env.TELEGRAM_BOT_TOKEN = '123:SECRET';
    process.env.TELEGRAM_API_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterEach(async () => {
    process.env = { ...env };
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  });

  it('sends JSON and returns the result', async () => {
    await expect(new TelegramClient().call('getMe', { a: 1 })).resolves.toEqual({ username: 'shop_bot' });
    expect(seen).toEqual([{ url: '/bot123:SECRET/getMe', body: '{"a":1}' }]);
  });

  it('turns every failure into a TelegramError without the token', async () => {
    const client = new TelegramClient();
    const fails = async (timeoutMs?: number) => {
      const e = await client.call('sendMessage', {}, { timeoutMs }).then(() => undefined, (x) => x);
      expect(e).toBeInstanceOf(TelegramError);
      expect(JSON.stringify(e) + e.message + e.stack).not.toContain('SECRET');
      return e as TelegramError;
    };
    reply = (send) => send(429, JSON.stringify({ ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 7 } }));
    expect(await fails()).toMatchObject({ code: 429, retryAfter: 7, message: 'Too Many Requests' });
    reply = (send) => send(502, '<html>');
    expect(await fails()).toMatchObject({ code: 502 });
    reply = () => {};
    expect(await fails(60)).toMatchObject({ code: 0, message: 'Telegram does not answer' });
    process.env.TELEGRAM_API_URL = 'http://127.0.0.1:1';
    expect(await fails()).toMatchObject({ code: 0 });
  });

  it('is off without a token', () => {
    expect(new TelegramClient().configured).toBe(true);
    process.env.TELEGRAM_BOT_TOKEN = ' ';
    expect(new TelegramClient().configured).toBe(false);
  });
});

describe('orderMessage', () => {
  it('fits Telegram even for a very long order', () => {
    const items = Array.from({ length: 80 }, (_, i) => ({ productName: `Моли ${i} ${'ном '.repeat(15)}`, quantity: 1, lineTotal: 10 }));
    const text = orderMessage({ id: 1, total: 800, customerId: 1, deliveryAddress: 'А'.repeat(300), note: 'Э'.repeat(500), customer: null, items } as any);
    expect(text).toContain('• ва боз 50 мол');
    expect(text.length).toBeLessThan(4096);
  });
});
