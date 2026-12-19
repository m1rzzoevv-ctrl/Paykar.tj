import { Injectable } from '@nestjs/common';
import http from 'node:http';
import https from 'node:https';

/** Telegram refused, or did not answer (code 0). Never carries the bot token. */
export class TelegramError extends Error {
  constructor(
    readonly code: number,
    message: string,
    /** Seconds Telegram asks to wait (code 429). */
    readonly retryAfter = 0,
  ) {
    super(message);
  }
}

interface Answer<T> {
  ok: boolean;
  result: T;
  error_code?: number;
  description?: string;
  parameters?: { retry_after?: number };
}

/** Calls the Telegram Bot API. The token is read from TELEGRAM_BOT_TOKEN and is never logged. */
@Injectable()
export class TelegramClient {
  get configured() {
    return !!process.env.TELEGRAM_BOT_TOKEN?.trim();
  }

  call<T>(method: string, body: object = {}, opts: { timeoutMs?: number; signal?: AbortSignal } = {}): Promise<T> {
    const { timeoutMs = 20_000, signal } = opts;
    // TELEGRAM_API_URL: a self-hosted Bot API server, or a stand-in for tests.
    const url = new URL(
      `/bot${process.env.TELEGRAM_BOT_TOKEN?.trim()}/${method}`,
      process.env.TELEGRAM_API_URL || 'https://api.telegram.org',
    );
    return new Promise((resolve, reject) => {
      const options = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        timeout: timeoutMs,
        signal,
        // Node gives each address 250 ms to connect. On a slow line that is too
        // little and every call fails, so `fetch` is not used here.
        autoSelectFamily: true,
        autoSelectFamilyAttemptTimeout: 4_000,
      };
      const req = (url.protocol === 'http:' ? http : https).request(url, options, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('error', (e) => reject(new TelegramError(0, e.message)));
        res.on('end', () => {
          let answer: Answer<T>;
          try {
            answer = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          } catch {
            return reject(new TelegramError(res.statusCode ?? 0, 'Telegram sent an unreadable answer'));
          }
          if (answer.ok) return resolve(answer.result);
          reject(
            new TelegramError(
              answer.error_code ?? res.statusCode ?? 0,
              answer.description ?? 'Telegram refused',
              answer.parameters?.retry_after,
            ),
          );
        });
      });
      req.on('timeout', () => req.destroy(new TelegramError(0, 'Telegram does not answer')));
      req.on('error', (e: NodeJS.ErrnoException) =>
        reject(e instanceof TelegramError ? e : new TelegramError(0, e.code ?? e.message)),
      );
      req.end(JSON.stringify(body));
    });
  }
}
