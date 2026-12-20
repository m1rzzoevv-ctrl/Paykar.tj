import type { Category, Customer, Order, Product } from './api';
import { translate, type Lang } from './i18n';

// Department colours, in category order. A category keeps its colour on the map, signs and chips.
export const DEPT_COLORS = [
  '#3f9d3a', '#2f7fd0', '#c9822b', '#c23b3b', '#1d9aa8', '#d0459a', '#8a6b3d', '#6a5acd',
  '#e0a400', '#4c8c74', '#b3542e', '#567bb0', '#8f3f8f', '#5f8f2f', '#a0522d', '#2e6f8e',
];

export interface Settings {
  lang: Lang;
  sound: boolean;
  sens: number; // 0.2 … 2
  fov: number; // 55 … 90
  hq: boolean; // post-processing and shadows
}

export interface SavedOrder extends Order {
  pay: string;
  sub: number;
  customerName: string;
  savedAt: number;
}

type Listener = (data?: unknown) => void;

const KEY = 'paykar';

function load<T>(name: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${KEY}.${name}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function save(name: string, value: unknown) {
  try {
    localStorage.setItem(`${KEY}.${name}`, JSON.stringify(value));
  } catch {
    /* private mode: keep it in memory only */
  }
}

// Tajik is the shop's own language: it is the default, and once (when Tajik was added)
// it replaces a language saved earlier.
function startLang(): Lang {
  return 'tg';
}
function tajikOnce(): Partial<Settings> {
  try {
    if (localStorage.getItem('paykar.tg')) return {};
    localStorage.setItem('paykar.tg', '1');
  } catch {
    return {};
  }
  return { lang: 'tg' };
}

// The realistic graphics (shadows, ambient occlusion, glow) are on by default; once, when they
// came, they replace an older saved "off".
function realOnce(): Partial<Settings> {
  try {
    if (localStorage.getItem('paykar.real')) return {};
    localStorage.setItem('paykar.real', '1');
  } catch {
    return {};
  }
  return { hq: true };
}

export class Store {
  categories: Category[] = [];
  products: Product[] = [];
  byId = new Map<number, Product>();
  catById = new Map<number, Category>();
  colorOf = new Map<number, string>();

  settings: Settings = { lang: startLang(), sound: true, sens: 1, fov: 70, hq: true, ...load<Partial<Settings>>('settings', {}), ...tajikOnce(), ...realOnce() };
  cart = new Map<number, number>(load<[number, number][]>('cart', []));
  customer: Customer | null = load<Customer | null>('customer', null);
  knownCustomers: Customer[] = load<Customer[]>('customers', []);
  orders: SavedOrder[] = load<SavedOrder[]>('orders', []);

  private listeners = new Map<string, Set<Listener>>();

  // returns a function that removes the listener
  on(ev: string, fn: Listener) {
    if (!this.listeners.has(ev)) this.listeners.set(ev, new Set());
    this.listeners.get(ev)!.add(fn);
    return () => void this.listeners.get(ev)!.delete(fn);
  }
  emit(ev: string, data?: unknown) {
    this.listeners.get(ev)?.forEach((fn) => fn(data));
  }

  t = (key: string, vars?: Record<string, string | number>) => translate(this.settings.lang, key, vars);
  get lang() {
    return this.settings.lang;
  }

  setCatalog(categories: Category[], products: Product[]) {
    const used = new Set(products.map((p) => p.categoryId));
    this.categories = categories.filter((c) => used.has(c.id));
    this.products = products;
    this.byId = new Map(products.map((p) => [p.id, p]));
    this.catById = new Map(categories.map((c) => [c.id, c]));
    this.colorOf = new Map(this.categories.map((c, i) => [c.id, DEPT_COLORS[i % DEPT_COLORS.length]]));
    // Drop cart lines whose product is gone; cap the rest at the stock.
    for (const [id, q] of this.cart) {
      const p = this.byId.get(id);
      if (!p || p.stock <= 0) this.cart.delete(id);
      else if (q > p.stock) this.cart.set(id, p.stock);
    }
    this.saveCart();
  }

  set<K extends keyof Settings>(key: K, value: Settings[K]) {
    this.settings[key] = value;
    save('settings', this.settings);
    this.emit(key === 'lang' ? 'lang' : 'settings');
  }

  // ---- cart ----
  qty(id: number) {
    return this.cart.get(id) ?? 0;
  }
  get count() {
    let n = 0;
    for (const q of this.cart.values()) n += q;
    return n;
  }
  get lines() {
    return [...this.cart]
      .map(([id, q]) => ({ p: this.byId.get(id)!, q }))
      .filter((l) => l.p);
  }
  get sums() {
    let total = 0;
    let sub = 0;
    for (const { p, q } of this.lines) {
      total += p.price * q;
      sub += (p.oldPrice && p.oldPrice > p.price ? p.oldPrice : p.price) * q;
    }
    return { total, sub, saved: sub - total };
  }

  // Returns a message key when the product cannot be added.
  add(id: number, n = 1): string | null {
    const p = this.byId.get(id);
    if (!p) return null;
    const have = this.qty(id);
    if (p.stock <= 0) return 'toast.out';
    if (have >= 100) return 'toast.cap';
    if (have + n > p.stock) return 'toast.max';
    this.cart.set(id, have + n);
    this.saveCart();
    this.emit('cart', { type: 'add', id });
    return null;
  }
  remove(id: number, n = 1) {
    const have = this.qty(id);
    if (!have) return false;
    if (have - n <= 0) this.cart.delete(id);
    else this.cart.set(id, have - n);
    this.saveCart();
    this.emit('cart', { type: 'remove', id });
    return true;
  }
  clear() {
    this.cart.clear();
    this.saveCart();
    this.emit('cart', { type: 'clear' });
  }
  private saveCart() {
    save('cart', [...this.cart]);
  }

  // ---- customer and orders ----
  setCustomer(c: Customer | null) {
    this.customer = c;
    save('customer', c);
    this.emit('customer');
    if (c) {
      this.knownCustomers = [c, ...this.knownCustomers.filter((k) => k.id !== c.id)].slice(0, 10);
      save('customers', this.knownCustomers);
    }
  }
  findKnown(phone: string) {
    const d = phone.replace(/\D/g, '');
    return this.knownCustomers.find((c) => c.phone.replace(/\D/g, '') === d) ?? null;
  }
  addOrder(o: SavedOrder) {
    this.orders = [o, ...this.orders].slice(0, 30);
    save('orders', this.orders);
    this.emit('customer');
  }
}
