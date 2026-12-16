import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;

/** Blocks a username for 15 minutes after 5 wrong passwords (kept in memory). */
@Injectable()
export class LoginThrottle {
  private readonly fails = new Map<string, { count: number; until: number }>();

  check(key: string) {
    const entry = this.fails.get(key);
    if (entry && entry.count >= MAX_FAILS && entry.until > Date.now()) {
      const minutes = Math.ceil((entry.until - Date.now()) / 60000);
      throw new HttpException(`Too many failed tries. Try again in ${minutes} min.`, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  fail(key: string) {
    const now = Date.now();
    const entry = this.fails.get(key);
    const count = entry && entry.until > now ? entry.count + 1 : 1;
    this.fails.set(key, { count, until: now + WINDOW_MS });
  }

  reset(key: string) {
    this.fails.delete(key);
  }
}
