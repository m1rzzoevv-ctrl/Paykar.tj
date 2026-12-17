import type { Product } from '../api';
import { catName, fold, LANGS, money } from '../i18n';
import type { Store } from '../store';
import type { Layout } from '../world/layout';
import { drawRoute, drawYou, faceRect, renderPlan, toMap } from '../world/map2d';
import { h, icon, kbd, price, thumbImg, toast } from './dom';

export type PanelName = 'basket' | 'search' | 'map' | 'menu' | 'till' | 'receipt';
export type RouteTarget = { kind: 'product'; id: number } | { kind: 'dept'; catId: number } | { kind: 'tills' };

export interface AppActions {
  close(): void;
  open(p: PanelName): void;
  routeTo(t: RouteTarget): void;
  where(): { x: number; z: number; yaw: number; route: { x: number; z: number }[] };
  layout(): Layout;
  reload(): void;
  take(id: number): boolean;
}

export abstract class Panel {
  el!: HTMLElement;
  focusEl?: HTMLElement;
  constructor(
    protected store: Store,
    protected app: AppActions,
  ) {}
  abstract render(): void;
  onCart() {}
  protected head(titleKey: string, sub?: Node | string | null, extra?: Node | null) {
    return h(
      'header',
      { class: 'head' },
      h('div', { class: 'head-t' }, h('h2', { id: `${titleKey}-h` }, this.store.t(titleKey)), sub ? h('p', { class: 'head-s' }, sub) : null),
      extra ?? null,
      h('button', { class: 'x', type: 'button', onclick: () => this.app.close() }, kbd('Esc'), icon('x'), h('span', { class: 'sr' }, this.store.t('close'))),
    );
  }
}

// ------------------------------------------------------------------ basket
export class BasketPanel extends Panel {
  constructor(store: Store, app: AppActions) {
    super(store, app);
    this.el = h('section', { class: 'panel drawer basket', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'basket.title-h', tabindex: '-1' });
  }
  onCart() {
    this.render();
  }
  render() {
    const { store } = this;
    const t = store.t;
    const lines = store.lines;
    const n = store.count;
    const { total, sub, saved } = store.sums;
    if (!lines.length) {
      const offers = store.products.filter((p) => p.oldPrice && p.oldPrice > p.price && p.stock > 0).slice(0, 6);
      this.el.replaceChildren(
        this.head('basket.title'),
        h(
          'div',
          { class: 'bk-body scroll' },
          h(
            'div',
            { class: 'bk-empty' },
            h('div', { class: 'bk-blank tk' }, h('span', { class: 'bk-zero' }, price(store, 0)), h('b', null, t('basket.empty'))),
            h('p', null, t('basket.emptyHint')),
            offers.length ? h('h3', null, t('basket.offers')) : null,
            offers.length ? h('ul', { class: 'bk-offers' }, offers.map((p) => this.offer(p))) : null,
          ),
        ),
      );
      return;
    }
    this.el.replaceChildren(
      this.head('basket.title', t('basket.n', { n })),
      h(
        'div',
        { class: 'bk-body scroll' },
        h('ul', { class: 'bk-list' }, lines.map(({ p, q }) => this.line(p, q))),
      ),
      h(
        'footer',
        { class: 'bk-foot' },
        h(
          'dl',
          null,
          saved > 0 ? h('div', null, h('dt', null, t('basket.sub')), h('dd', { class: 'num' }, money(sub))) : null,
          saved > 0 ? h('div', { class: 'bk-saved' }, h('dt', null, t('basket.saved')), h('dd', { class: 'num' }, `−${money(saved)}`)) : null,
          h('div', { class: 'bk-total' }, h('dt', null, t('basket.total')), h('dd', null, price(store, total, 'bk-sum'))),
        ),
        h('button', { class: 'btn btn-l', type: 'button', onclick: () => this.app.routeTo({ kind: 'tills' }) }, icon('way'), t('basket.route')),
        h(
          'div',
          { class: 'bk-links' },
          h('button', { class: 'link', type: 'button', onclick: () => this.app.open('till') }, icon('till'), t('basket.pay')),
          h('button', { class: 'link', type: 'button', onclick: () => store.clear() }, icon('trash'), t('basket.clear')),
        ),
      ),
    );
    this.focusEl = this.el.querySelector<HTMLElement>('.btn') ?? undefined;
  }
  private line(p: Product, q: number) {
    const { store } = this;
    const t = store.t;
    const sale = !!p.oldPrice && p.oldPrice > p.price;
    return h(
      'li',
      { class: 'bk-line' },
      thumbImg(store, p),
      h(
        'div',
        { class: 'bk-what' },
        h('b', null, p.name),
        h('span', { class: 'bk-meta' }, [p.brand, p.size].filter(Boolean).join(' · ')),
        h(
          'span',
          { class: 'bk-each num' },
          `${money(p.price)} ${t('cur')}${p.unit === 'kg' ? `/${t('unit.kg')}` : ''}`,
          sale ? h('s', null, money(p.oldPrice!)) : null,
        ),
        h(
          'div',
          { class: 'bk-row' },
          h(
            'span',
            { class: 'step' },
            h('button', { class: 'step-b', type: 'button', 'aria-label': '−1', onclick: () => store.remove(p.id) }, icon('minus')),
            h('span', { class: 'step-n' }, `${q}${p.unit === 'kg' ? ` ${t('unit.kg')}` : ''}`),
            h('button', {
              class: 'step-b', type: 'button', 'aria-label': '+1', disabled: q >= p.stock || q >= 100,
              onclick: () => {
                const err = store.add(p.id);
                if (err) toast(t(err, { what: p.name, n: p.stock }));
              },
            }, icon('plus')),
          ),
          h('b', { class: 'bk-line-sum num' }, money(p.price * q)),
        ),
        h('button', { class: 'link link-s', type: 'button', onclick: () => store.remove(p.id, q) }, t('basket.back')),
      ),
    );
  }
  private offer(p: Product) {
    const { store } = this;
    return h(
      'li',
      null,
      h(
        'button',
        { class: 'bk-offer', type: 'button', onclick: () => this.app.routeTo({ kind: 'product', id: p.id }) },
        thumbImg(store, p),
        h('span', null, h('b', null, p.name), h('span', { class: 'num' }, `${money(p.price)} `, h('s', null, money(p.oldPrice!)))),
        icon('way'),
      ),
    );
  }
}

// ------------------------------------------------------------------ search
export class SearchPanel extends Panel {
  private field: HTMLInputElement;
  private chips = h('div', { class: 'chips', role: 'group' });
  private list = h('ul', { class: 'sr-list' });
  private count = h('p', { class: 'sr-count', 'aria-live': 'polite' });
  private cat: number | null = null;
  private index: { p: Product; key: string }[] = [];

  constructor(store: Store, app: AppActions) {
    super(store, app);
    this.field = h('input', {
      class: 'field', type: 'search', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search',
      oninput: () => this.results(),
    });
    this.el = h('section', { class: 'panel wide search', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'search.title-h', tabindex: '-1' });
    this.focusEl = this.field;
  }
  render() {
    const { store } = this;
    const t = store.t;
    this.field.placeholder = t('search.ph');
    this.field.setAttribute('aria-label', t('search.ph'));
    // search in the name, brand, size and every language's category name
    this.index = store.products.map((p) => {
      const c = store.catById.get(p.categoryId);
      return { p, key: fold(`${p.name} ${p.brand} ${p.size} ${c?.nameUz} ${c?.nameRu} ${c?.nameEn}`) };
    });
    const chip = (id: number | null, label: string, color?: string) =>
      h('button', {
        class: 'chip', type: 'button', 'aria-pressed': String(this.cat === id), style: color ? { '--c': color } : undefined,
        onclick: () => {
          this.cat = this.cat === id ? null : id;
          this.render();
        },
      }, color ? h('i') : null, label);
    this.chips.replaceChildren(
      chip(null, t('search.all')),
      ...store.categories.map((c) => chip(c.id, catName(c, store.lang), store.colorOf.get(c.id))),
    );
    this.el.replaceChildren(
      this.head('search.title', null, h('label', { class: 'sr-field' }, icon('search'), this.field)),
      h('div', { class: 'sr-body' }, this.chips, this.count, h('div', { class: 'scroll sr-scroll' }, this.list)),
    );
    this.results();
  }
  onCart() {
    this.results();
  }
  private results() {
    const { store } = this;
    const t = store.t;
    const q = fold(this.field.value);
    const words = q.split(' ').filter(Boolean);
    let found = this.index.filter(({ p, key }) => (this.cat === null || p.categoryId === this.cat) && words.every((w) => key.includes(w)));
    if (words.length) {
      found = found.sort((a, b) => Number(!fold(a.p.name).startsWith(words[0])) - Number(!fold(b.p.name).startsWith(words[0])));
    }
    this.count.textContent = found.length ? t('search.found', { n: found.length }) : t('search.none');
    this.list.replaceChildren(...found.slice(0, 120).map(({ p }) => this.item(p)));
  }
  private item(p: Product) {
    const { store } = this;
    const t = store.t;
    const sale = !!p.oldPrice && p.oldPrice > p.price;
    const c = store.catById.get(p.categoryId);
    const q = store.qty(p.id);
    return h(
      'li',
      { class: `sr-item tk${sale ? ' is-yellow' : ''}`, style: { '--c': store.colorOf.get(p.categoryId) ?? '#888' } },
      h('div', { class: 'tk-top' }, catName(c, store.lang)),
      h(
        'div',
        { class: 'sr-main' },
        thumbImg(store, p),
        h(
          'div',
          { class: 'sr-what' },
          p.brand ? h('span', { class: 'card-brand' }, p.brand) : null,
          h('b', null, p.name),
          h('span', { class: 'card-size' }, p.size),
        ),
      ),
      h('div', { class: 'sr-cost' }, price(store, p.price, 'is-small', p.unit), sale ? h('s', { class: 'num' }, money(p.oldPrice!)) : null),
      h(
        'div',
        { class: 'sr-acts' },
        h('button', {
          class: 'btn btn-s', type: 'button', disabled: p.stock <= 0,
          onclick: () => this.app.take(p.id),
        }, icon(p.stock > 0 ? 'plus' : 'x'), p.stock > 0 ? t('card.add') : t('card.out'), q ? h('span', { class: 'sr-q' }, `${q}`) : null),
        h('button', { class: 'link', type: 'button', onclick: () => this.app.routeTo({ kind: 'product', id: p.id }) }, icon('way'), t('search.route')),
      ),
    );
  }
}

// ------------------------------------------------------------------ map
export class MapPanel extends Panel {
  private raf = 0;
  constructor(store: Store, app: AppActions) {
    super(store, app);
    this.el = h('section', { class: 'panel wide map', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'map.title-h', tabindex: '-1' });
  }
  render() {
    const { store } = this;
    const t = store.t;
    const l = this.app.layout();
    const S = 40; // px per metre on the canvas
    const plan = renderPlan(l, store, S);
    const cv = h('canvas', { width: plan.width, height: plan.height });
    const names = h('div', { class: 'mp-names' });
    const box = h('div', { class: 'mp-box', style: { aspectRatio: `${l.W} / ${l.D}` } }, cv, names, h('div', { class: 'mp-you' }, icon('arrow'), t('map.you')));
    const pct = (x: number, z: number) => {
      const m = toMap(l, S, x, z);
      return { left: `${(m.x / plan.width) * 100}%`, top: `${(m.y / plan.height) * 100}%` };
    };
    const list = h('ul', { class: 'mp-list' });
    for (const d of l.depts) {
      if (!d.faces.length) continue;
      // label at the middle of the department's faces
      let x = 0;
      let z = 0;
      for (const f of d.faces) {
        const r = faceRect(f);
        x += (r.x0 + r.x1) / 2;
        z += (r.z0 + r.z1) / 2;
      }
      x /= d.faces.length;
      z /= d.faces.length;
      const go = () => this.app.routeTo({ kind: 'dept', catId: d.cat.id });
      names.appendChild(
        h('button', { class: 'mp-pin', type: 'button', style: { ...pct(x, z), '--c': d.color }, title: catName(d.cat, store.lang), onclick: go }, String(d.num)),
      );
      list.appendChild(
        h('li', null, h('button', { class: 'mp-item', type: 'button', style: { '--c': d.color }, onclick: go }, h('i', null, String(d.num)), h('span', null, catName(d.cat, store.lang)), icon('way'))),
      );
    }
    const tx = (l.tills[0].x + l.tills[l.tills.length - 1].x) / 2;
    names.appendChild(
      h('button', { class: 'mp-name', type: 'button', style: pct(tx, -3.2), onclick: () => this.app.routeTo({ kind: 'tills' }) }, icon('till'), t('map.tills')),
    );
    names.appendChild(h('span', { class: 'mp-name is-plain', style: pct((l.door.x0 + l.door.x1) / 2, -0.6) }, t('map.entrance')));
    list.appendChild(
      h('li', null, h('button', { class: 'mp-item', type: 'button', style: { '--c': '#3b3b42' }, onclick: () => this.app.routeTo({ kind: 'tills' }) }, h('i', null, icon('till')), h('span', null, t('map.tills')), icon('way'))),
    );
    this.el.replaceChildren(
      this.head('map.title', t('map.hint')),
      h('div', { class: 'mp-body' }, h('div', { class: 'mp-room' }, box), h('div', { class: 'mp-side scroll' }, list)),
    );
    const you = box.querySelector<HTMLElement>('.mp-you')!;
    const ctx = cv.getContext('2d')!;
    cancelAnimationFrame(this.raf);
    const draw = () => {
      if (!this.el.isConnected || this.el.hidden) return;
      const w = this.app.where();
      ctx.drawImage(plan, 0, 0);
      drawRoute(ctx, l, S, w.route, 6);
      const m = toMap(l, S, w.x, w.z);
      drawYou(ctx, m.x, m.y, w.yaw, 16);
      Object.assign(you.style, pct(w.x, w.z));
      this.raf = requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
    this.focusEl = list.querySelector<HTMLElement>('button') ?? undefined;
  }
}

// ------------------------------------------------------------------ menu
export class MenuPanel extends Panel {
  constructor(store: Store, app: AppActions) {
    super(store, app);
    this.el = h('section', { class: 'panel wide menu', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'menu.title-h', tabindex: '-1' });
  }
  render() {
    const { store } = this;
    const t = store.t;
    const s = store.settings;
    const slider = (key: 'sens' | 'fov', min: number, max: number, step: number, fmt: (v: number) => string) => {
      const out = h('output', null, fmt(s[key]));
      const input = h('input', {
        type: 'range', min: String(min), max: String(max), step: String(step), value: String(s[key]),
        style: { '--v': `${((s[key] - min) / (max - min)) * 100}%` },
        oninput: (e: Event) => {
          const v = Number((e.target as HTMLInputElement).value);
          store.set(key, v);
          out.textContent = fmt(v);
          input.style.setProperty('--v', `${((v - min) / (max - min)) * 100}%`);
        },
      });
      return h('label', { class: 'mn-row mn-slide' }, h('span', null, t(key === 'sens' ? 'menu.sens' : 'menu.fov')), out, input);
    };
    const keys: [Node[], string][] = [
      [[...kbd('W', 'A', 'S', 'D')], 'ctl.walk'],
      [[...kbd('Shift')], 'ctl.run'],
      [[icon('mouse')], 'ctl.look'],
      [[icon('hand'), h('span', { class: 'or' }, t('or')), ...kbd('E')], 'ctl.take'],
      [[...kbd('Q')], 'ctl.put'],
      [[...kbd('B')], 'ctl.basket'],
      [[...kbd('F')], 'ctl.search'],
      [[...kbd('M')], 'ctl.map'],
      [[...kbd('T')], 'ctl.cart'],
      [[...kbd('Enter')], 'ctl.till'],
      [[...kbd('Esc')], 'ctl.menu'],
    ];
    const c = store.customer;
    const orders = store.orders.slice(0, 5);
    this.el.replaceChildren(
      this.head('menu.title'),
      h(
        'div',
        { class: 'mn-body' },
        h(
          'div',
          { class: 'mn-a' },
          h('h3', null, t('menu.lang')),
          h('div', { class: 'lang lang-light' }, LANGS.map((l) => h('button', { type: 'button', 'aria-pressed': String(s.lang === l.id), onclick: () => store.set('lang', l.id) }, l.label))),
          h('h3', null, t('menu.settings')),
          h('button', {
            class: 'mn-row mn-switch', type: 'button', role: 'switch', 'aria-checked': String(s.sound),
            onclick: () => {
              store.set('sound', !s.sound);
              this.render();
            },
          }, h('span', null, t('menu.sound')), h('i')),
          slider('sens', 0.3, 2, 0.1, (v) => `${v.toFixed(1)}×`),
          slider('fov', 55, 90, 1, (v) => `${v}°`),
          c ? h('h3', null, t('menu.customer')) : null,
          c
            ? h('div', { class: 'mn-who' }, h('span', null, h('b', null, c.fullName), h('span', null, c.phone)), h('button', {
                class: 'link', type: 'button', onclick: () => {
                  store.setCustomer(null);
                  this.render();
                },
              }, t('menu.forget')))
            : null,
          h('h3', null, t('menu.orders')),
          orders.length
            ? h('ul', { class: 'mn-orders' }, orders.map((o) =>
                h('li', null, h('b', null, `№ ${o.id}`), h('span', null, new Date(o.savedAt).toLocaleDateString(store.lang === 'en' ? 'en-GB' : store.lang)), h('span', { class: 'num' }, `${money(o.total)} ${t('cur')}`)),
              ))
            : h('p', { class: 'mn-note' }, t('menu.noOrders')),
        ),
        h(
          'div',
          { class: 'mn-b' },
          h('h3', null, t('menu.keys')),
          h('dl', { class: 'mn-keys' }, keys.map(([k, label]) => h('div', null, h('dt', null, k), h('dd', null, t(label))))),
          h('button', { class: 'link', type: 'button', onclick: () => this.app.reload() }, icon('reload'), t('menu.reload')),
        ),
      ),
      h('footer', { class: 'mn-foot' }, h('p', null, t('menu.note')), h('button', { class: 'btn btn-l', type: 'button', onclick: () => this.app.close() }, t('menu.continue'))),
    );
    this.focusEl = this.el.querySelector<HTMLElement>('.mn-foot .btn') ?? undefined;
  }
}
