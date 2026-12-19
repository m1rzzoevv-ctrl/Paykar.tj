import {
  BadGatewayException,
  ConflictException,
  Injectable,
  Logger,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { IsNull, Not, Repository } from 'typeorm';
import { Admin, AdminRole } from '../admins/admin.entity.js';
import type { Order } from '../orders/order.entity.js';
import { orderMessage } from './order-message.js';
import { TelegramClient, TelegramError } from './telegram.client.js';
import { TelegramLinkDto, TelegramStatusDto } from './telegram.dto.js';

const LINK_MINUTES = 10;
const ATTEMPTS = 4;

interface Message {
  text?: string;
  chat: { id: number; type: string };
  from?: { username?: string; first_name?: string; last_name?: string };
}

/**
 * Tells super admins about new orders in Telegram.
 *
 * A bot cannot write first, and anyone can find it, so each super admin connects
 * their own chat: the panel gives them a one-time link, and pressing Start in
 * Telegram sends its code back to us. Without a code nobody gets anything:
 * orders carry customers' names, phones and addresses.
 */
@Injectable()
export class TelegramService implements OnModuleDestroy {
  private readonly log = new Logger('Telegram');
  private readonly links = new Map<string, { adminId: number; expires: number }>();
  private readonly stop = new AbortController();
  private botName?: string;
  private listening = false;

  constructor(
    @InjectRepository(Admin) private readonly admins: Repository<Admin>,
    private readonly client: TelegramClient,
  ) {}

  onModuleDestroy() {
    this.links.clear();
    this.stop.abort();
  }

  // ---------- Connecting ----------

  async status(adminId: number): Promise<TelegramStatusDto> {
    const a = await this.chatOf(adminId);
    return {
      configured: this.client.configured,
      connected: !!a?.telegramChatId,
      account: a?.telegramChatId ? a.telegramName : null,
    };
  }

  async createLink(adminId: number): Promise<TelegramLinkDto> {
    if (!this.client.configured) throw new ServiceUnavailableException('TELEGRAM_BOT_TOKEN is not set on the server');
    try {
      this.botName ??= (await this.client.call<{ username: string }>('getMe')).username;
    } catch (e) {
      this.log.warn(`getMe: ${reason(e)}`);
      throw new BadGatewayException(
        e instanceof TelegramError && e.code === 401 ? 'Telegram does not accept the bot token' : 'Telegram does not answer',
      );
    }
    for (const [code, link] of this.links) if (link.adminId === adminId) this.links.delete(code);
    const code = randomBytes(16).toString('base64url');
    const expires = Date.now() + LINK_MINUTES * 60_000;
    this.links.set(code, { adminId, expires });
    void this.listen();
    return { url: `https://t.me/${this.botName}?start=${code}`, expiresAt: new Date(expires) };
  }

  async disconnect(adminId: number) {
    await this.admins.update(adminId, { telegramChatId: null, telegramName: null });
  }

  async sendTest(adminId: number) {
    const chat = (await this.chatOf(adminId))?.telegramChatId;
    if (!chat) throw new ConflictException('Telegram is not connected');
    try {
      await this.send(chat, '👋 Ин хабари санҷишӣ аст. Хабари ҳар фармоиши нав ба ҳамин ҷо меояд.');
    } catch (e) {
      this.log.warn(`sendMessage: ${reason(e)}`);
      if (!isGone(e)) throw new BadGatewayException('Telegram does not answer');
      await this.forget(chat);
      throw new ConflictException('The bot is blocked in Telegram');
    }
  }

  private chatOf(adminId: number) {
    return this.admins.findOne({
      where: { id: adminId },
      select: { id: true, telegramChatId: true, telegramName: true },
    });
  }

  private hasOpenLink() {
    const now = Date.now();
    for (const [code, link] of this.links) if (link.expires < now) this.links.delete(code);
    return this.links.size > 0;
  }

  /**
   * Reads the bot's messages, but only while someone is connecting. Telegram lets
   * one server read at a time, so a local and a live server can share a bot.
   */
  private async listen() {
    if (this.listening) return;
    this.listening = true;
    let offset = 0;
    try {
      while (this.hasOpenLink()) {
        try {
          const updates = await this.client.call<{ update_id: number; message?: Message }[]>(
            'getUpdates',
            { offset, timeout: 20, allowed_updates: ['message'] },
            { timeoutMs: 35_000, signal: this.stop.signal },
          );
          for (const u of updates) {
            offset = u.update_id + 1;
            if (u.message) await this.onMessage(u.message);
          }
        } catch (e) {
          if (this.stop.signal.aborted) return;
          this.log.warn(`getUpdates: ${reason(e)}`);
          await this.pause(3_000);
        }
      }
      // Marks the messages as read, so the next reader does not get them again.
      if (offset) await this.client.call('getUpdates', { offset, timeout: 0 }, { signal: this.stop.signal }).catch(() => {});
    } finally {
      this.listening = false;
      // A link made during the last call above.
      if (this.hasOpenLink()) void this.listen();
    }
  }

  private async onMessage({ text, chat, from }: Message) {
    const code = /^\/start (\S+)$/.exec(text?.trim() ?? '')?.[1] ?? '';
    const link = this.links.get(code);
    // Never a group: everyone in it would see the customers' phones and addresses.
    if (!link || link.expires < Date.now() || chat.type !== 'private') return;
    this.links.delete(code);

    const admin = await this.admins.findOneBy({ id: link.adminId, role: AdminRole.SUPER_ADMIN, isActive: true });
    if (!admin) return;
    const name = from?.username ? `@${from.username}` : [from?.first_name, from?.last_name].filter(Boolean).join(' ');
    await this.admins.update(admin.id, { telegramChatId: String(chat.id), telegramName: (name || 'Telegram').slice(0, 120) });
    this.log.log(`Super admin "${admin.username}" connected Telegram`);
    await this.deliver(String(chat.id), '✅ Пайваст шуд! Акнун хабари ҳар фармоиши нав ба ҳамин ҷо меояд.');
  }

  // ---------- Sending ----------

  /** Sends the order to every connected super admin. Never delays or breaks the order itself. */
  orderPlaced(order: Order): void {
    if (!this.client.configured) return;
    this.announce(order).catch((e) => this.log.error(`Order ${order.id} was not announced: ${reason(e)}`));
  }

  private async announce(order: Order) {
    const text = orderMessage(order);
    const rows = await this.admins.find({
      where: { role: AdminRole.SUPER_ADMIN, isActive: true, telegramChatId: Not(IsNull()) },
      select: { id: true, telegramChatId: true },
    });
    const chats = new Set(rows.map((a) => a.telegramChatId!));
    await Promise.all([...chats].map((chat) => this.deliver(chat, text)));
  }

  /** Tries again when Telegram is slow or busy; gives up a chat that blocked the bot. */
  private async deliver(chat: string, text: string) {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.send(chat, text);
      } catch (e) {
        if (isGone(e)) {
          this.log.warn('A super admin blocked the bot: Telegram disconnected');
          return this.forget(chat);
        }
        const temporary = e instanceof TelegramError && (e.code === 0 || e.code === 429 || e.code >= 500);
        if (!temporary || attempt === ATTEMPTS || this.stop.signal.aborted) {
          this.log.error(`sendMessage: ${reason(e)}`);
          return;
        }
        // 2, 8, 32 seconds, or as long as Telegram asks.
        await this.pause(Math.max(e.retryAfter * 1_000, 2_000 * 4 ** (attempt - 1)));
      }
    }
  }

  private async send(chat: string, text: string) {
    await this.client.call('sendMessage', {
      chat_id: chat,
      text,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
    });
  }

  private async forget(chat: string) {
    await this.admins.update({ telegramChatId: chat }, { telegramChatId: null, telegramName: null });
  }

  private async pause(ms: number) {
    await sleep(ms, undefined, { signal: this.stop.signal }).catch(() => {});
  }
}

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The person blocked the bot or deleted their account: no use trying again. */
const isGone = (e: unknown) =>
  e instanceof TelegramError && (e.code === 403 || (e.code === 400 && /chat not found/i.test(e.message)));
