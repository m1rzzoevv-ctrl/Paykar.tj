import { Injectable, Logger } from '@nestjs/common';
import type { Order } from '../orders/order.entity.js';

const API = 'https://api.telegram.org';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Prices are stored in whole UZS; the shop shows somoni, like the website does. */
export function somoni(uzs: number, rate = Number(process.env.UZS_PER_SOMONI) || 1150): string {
  const [int, frac] = (uzs / rate).toFixed(2).split('.');
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${frac}`;
}

/** The text admins get in Telegram for a new order (Telegram HTML). */
export function orderMessage(order: Order): string {
  const c = order.customer;
  const lines = [
    `🛒 <b>Фармоиши нав #${order.id}</b>`,
    '',
    ...order.items.map((i) => `• ${esc(i.productName)} — ${i.quantity} × ${somoni(i.price)} = <b>${somoni(i.lineTotal)}</b>`),
    '',
    `💰 Ҳамагӣ: <b>${somoni(order.total)} сомонӣ</b>`,
    c ? `👤 ${esc(c.fullName)}, ${esc(c.phone)}` : `👤 Харидор #${order.customerId}`,
    `📍 ${esc(order.deliveryAddress)}`,
  ];
  if (order.note) lines.push(`📝 ${esc(order.note)}`);
  return lines.join('\n');
}

/**
 * Sends messages to the admins' Telegram through a bot.
 * Set TELEGRAM_BOT_TOKEN (from @BotFather) and TELEGRAM_CHAT_IDS (comma-separated) in .env.
 * Without them nothing is sent. A failed send is logged and never breaks the order.
 */
@Injectable()
export class TelegramService {
  private readonly log = new Logger('Telegram');

  private get token() {
    return process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  }

  get chatIds(): string[] {
    return (process.env.TELEGRAM_CHAT_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  }

  get configured() {
    return !!this.token && this.chatIds.length > 0;
  }

  private async call<T>(method: string, body?: object): Promise<T> {
    const res = await fetch(`${API}/bot${this.token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await res.json().catch(() => null)) as { ok: boolean; result: T; description?: string } | null;
    if (!json?.ok) throw new Error(json?.description ?? `HTTP ${res.status}`);
    return json.result;
  }

  /** Sends one text to every admin chat. Returns how many chats got it. */
  async send(text: string): Promise<{ sent: number; errors: string[] }> {
    if (!this.configured) return { sent: 0, errors: ['TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_IDS is not set'] };
    const results = await Promise.allSettled(
      this.chatIds.map((chat_id) =>
        this.call('sendMessage', { chat_id, text, parse_mode: 'HTML', disable_web_page_preview: true }),
      ),
    );
    const errors = results.flatMap((r, i) => (r.status === 'rejected' ? [`${this.chatIds[i]}: ${(r.reason as Error).message}`] : []));
    for (const e of errors) this.log.warn(`Could not send to ${e}`);
    return { sent: results.length - errors.length, errors };
  }

  /** Fire and forget: the order is already saved, Telegram must not slow it down or fail it. */
  newOrder(order: Order) {
    if (!this.configured) return;
    this.send(orderMessage(order)).catch((e: Error) => this.log.warn(`Order #${order.id}: ${e.message}`));
  }

  /** Chats that wrote to the bot lately, to find the chat id to put in TELEGRAM_CHAT_IDS. */
  async recentChats() {
    if (!this.token) return [];
    type Update = { message?: { chat: { id: number; type: string; title?: string; first_name?: string; username?: string } } };
    const updates = await this.call<Update[]>('getUpdates', { allowed_updates: ['message'] });
    const chats = new Map<number, { id: number; type: string; name: string }>();
    for (const u of updates) {
      const c = u.message?.chat;
      if (c) chats.set(c.id, { id: c.id, type: c.type, name: c.title ?? c.first_name ?? c.username ?? '' });
    }
    return [...chats.values()];
  }
}
