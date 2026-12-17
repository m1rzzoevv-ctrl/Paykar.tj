import type { Product } from '../api';
import { catName, money } from '../i18n';
import type { Store } from '../store';
import type { Layout } from '../world/layout';
import { drawRoute, drawYou, renderPlan, toMap } from '../world/map2d';
import { h, icon, kbd, price, text, thumbImg } from './dom';

export interface HudActions {
  open(panel: 'basket' | 'search' | 'map' | 'menu' | 'till'): void;
  take(): void;
  put(): void;
  clearRoute(): void;
}

const MINI_SCALE = 12; // px per metre

export class Hud {
  el: HTMLElement;
  private cross = h('div', { class: 'cross' });
  private mini = h('canvas', { class: 'mini-c', width: 304, height: 304 });
  private miniBtn: HTMLButtonElement;
  private blade = h('div', { class: 'blade', 'aria-live': 'polite' });
  private guide: HTMLElement;
  private guideT = h('b');
  private guideS = h('span');
  private bag: HTMLButtonElement;
  private bagN = h('span', { class: 'bag-n num' });
  private bagSum = h('span', { class: 'bag-sum num' });
  private tape = h('div', { class: 'tape', 'aria-hidden': 'true' });
  private card: HTMLElement;
  private near: HTMLButtonElement;
  private free: HTMLElement;
  private plan: HTMLCanvasElement | null = null;
  private layout: Layout | null = null;
  private shown: Product | null = null;
  private labels: { el: Element; key: string }[] = [];
  stick: HTMLElement | null = null;
  stickKnob: HTMLElement | null = null;
  useBtn: HTMLButtonElement | null = null;
  putBtn: HTMLButtonElement | null = null;

  constructor(
    private store: Store,
    act: HudActions,
    touch: boolean,
  ) {
    const L = (key: string, tag: 'span' | 'b' = 'span') => {
      const el = h(tag, null, store.t(key));
      this.labels.push({ el, key });
      return el;
    };
    this.miniBtn = h('button', { class: 'mini', type: 'button', onclick: () => act.open('map') }, this.mini, kbd('M'), h('span', { class: 'sr' }, L('ctl.map')));
    this.guide = h(
      'div',
      { class: 'guide', hidden: true },
      h('span', { class: 'guide-a' }, icon('arrow', 'ico guide-way'), icon('check', 'ico guide-ok')),
      h('span', { class: 'guide-t' }, this.guideT, this.guideS),
      h('button', { class: 'guide-x', type: 'button', onclick: () => act.clearRoute() }, icon('x'), h('span', { class: 'sr' }, L('close'))),
    );
    this.bag = h(
      'button',
      { class: 'bag is-empty', type: 'button', onclick: () => act.open('basket') },
      h('span', { class: 'bag-i' }, icon('basket'), this.bagN),
      this.bagSum,
      kbd('B'),
    );
    const rnd = (name: string, key: string, k: string, panel: 'search' | 'menu') =>
      h('button', { class: 'rnd', type: 'button', onclick: () => act.open(panel) }, icon(name), h('span', { class: 'sr' }, L(key)), kbd(k));

    this.card = h('div', { class: 'card', 'aria-live': 'polite' });
    this.near = h('button', { class: 'near', type: 'button', hidden: true, onclick: () => act.open('till') });
    this.free = h('div', { class: 'free', hidden: true }, L('hud.free'));

    this.el = h(
      'div',
      { class: 'hud' },
      this.cross,
      h('div', { class: 'hud-l' }, this.miniBtn, this.blade),
      h('div', { class: 'hud-m' }, this.guide),
      h(
        'div',
        { class: 'hud-r' },
        h('div', { class: 'hud-btns' }, rnd('search', 'ctl.search', 'F', 'search'), rnd('menu', 'ctl.menu', 'Esc', 'menu')),
        h('div', { class: 'bagbox' }, this.bag, this.tape),
      ),
      h('div', { class: 'hud-b' }, this.card, this.near, this.free),
    );

    if (touch) {
      this.stickKnob = h('div', { class: 'stick-k' });
      this.stick = h('div', { class: 'stick' }, this.stickKnob);
      this.useBtn = h('button', { class: 'use', type: 'button', onclick: () => act.take() }, h('span', { class: 'use-i' }, icon('basket')), h('span', { class: 'sr' }, L('ctl.take')));
      this.putBtn = h('button', { class: 'put', type: 'button', hidden: true, onclick: () => act.put() }, icon('minus'), L('card.put'));
      this.el.append(this.stick, this.useBtn, this.putBtn);
    }
    this.updateBag();
  }

  setLayout(l: Layout) {
    this.layout = l;
    this.plan = renderPlan(l, this.store, MINI_SCALE);
  }

  relabel() {
    for (const { el, key } of this.labels) text(el, this.store.t(key));
    this.updateBag();
    const p = this.shown;
    this.shown = null;
    this.setCard(p);
  }

  // ---- basket button ----
  updateBag(bump?: { type: string; id?: number }) {
    const n = this.store.count;
    const { total } = this.store.sums;
    text(this.bagN, n ? String(n) : '');
    text(this.bagSum, n ? `${money(total)}` : this.store.t('hud.empty'));
    this.bag.classList.toggle('is-empty', !n);
    this.bag.setAttribute('aria-label', `${this.store.t('basket.title')}: ${n}`);
    if (bump && bump.type !== 'clear') {
      this.bag.classList.remove('is-hit');
      void this.bag.offsetWidth;
      this.bag.classList.add('is-hit');
      const p = bump.id ? this.store.byId.get(bump.id) : null;
      if (p) this.strip(p, bump.type === 'remove');
    }
    if (this.shown) this.setCard(this.shown, true);
  }

  // a line printed on the till tape under the basket button
  private strip(p: Product, minus: boolean) {
    const row = h('div', { class: `strip${minus ? ' is-minus' : ''}` }, h('div', null, h('span', null, p.name), h('b', { class: 'num' }, `${minus ? '−' : '+'}${money(p.price)}`)));
    this.tape.prepend(row);
    requestAnimationFrame(() => row.classList.add('is-out'));
    while (this.tape.children.length > 3) this.tape.lastElementChild!.remove();
    setTimeout(() => {
      row.classList.remove('is-out');
      setTimeout(() => row.remove(), 300);
    }, 2400);
  }

  // ---- product card ----
  setCard(p: Product | null, force = false) {
    if (p === this.shown && !force) return;
    this.shown = p;
    this.el.classList.toggle('has-card', !!p);
    if (this.useBtn) this.useBtn.classList.toggle('is-on', !!p);
    if (this.putBtn) this.putBtn.hidden = !p || !this.store.qty(p.id);
    if (!p) {
      this.card.classList.remove('is-on');
      return;
    }
    const t = this.store.t;
    const sale = !!p.oldPrice && p.oldPrice > p.price;
    const inBag = this.store.qty(p.id);
    const pct = sale ? Math.round((1 - p.price / p.oldPrice!) * 100) : 0;
    this.card.className = `card is-on${sale ? ' is-yellow is-sale' : ''}`;
    this.card.replaceChildren(
      h('div', { class: 'card-top' }, h('b', null, sale ? t('card.sale') : ''), h('i', null, sale ? t('card.off', { p: pct }) : '')),
      h(
        'div',
        { class: 'card-t tk' },
        thumbImg(this.store, p, 'thumb card-pic'),
        h(
          'span',
          { class: 'card-what' },
          p.brand ? h('span', { class: 'card-brand' }, p.brand) : null,
          h('span', { class: 'card-name' }, p.name),
          h('span', { class: 'card-size' }, [p.size, p.unit === 'kg' ? t('card.perKg') : '', catName(this.store.catById.get(p.categoryId), this.store.lang)].filter(Boolean).join(' · ')),
        ),
        h('span', { class: 'card-cost' }, price(this.store, p.price, 'card-price', p.unit), h('s', { class: 'card-old num' }, sale ? money(p.oldPrice!) : '')),
      ),
      h(
        'div',
        { class: 'card-rail' },
        p.stock > 0
          ? h('span', { class: 'card-key only-keys' }, h('span', { class: 'mouse' }, icon('mouse')), t('or'), kbd('E'), t('card.add'))
          : h('span', { class: 'card-key' }, t('card.out')),
        inBag ? h('span', { class: 'card-key only-keys' }, kbd('Q'), t('card.put')) : null,
        h('span', { class: 'card-in' }, inBag ? t('card.in', { n: inBag }) : p.stock > 0 && p.stock < 10 ? t('card.left', { n: p.stock }) : ''),
      ),
    );
  }

  setFree(free: boolean) {
    this.free.hidden = !free;
    this.el.classList.toggle('is-free', free);
  }

  setAim(on: boolean) {
    this.cross.classList.toggle('is-on', on);
  }

  setNear(atTill: boolean) {
    if (!atTill) {
      this.near.hidden = true;
      return;
    }
    const empty = !this.store.count;
    this.near.hidden = false;
    this.near.classList.toggle('is-off', empty);
    this.near.replaceChildren(
      h('span', { class: 'near-i' }, icon('till')),
      h('b', null, this.store.t(empty ? 'hud.tillEmpty' : 'hud.till')),
      ...(empty ? [] : kbd('Enter')),
    );
  }

  setDept(name: string | null, color = '#d8232a') {
    if (!name) {
      this.blade.classList.remove('is-on');
      return;
    }
    if (this.blade.dataset.name === name) return;
    this.blade.dataset.name = name;
    this.blade.style.background = color;
    this.blade.replaceChildren(h('b', null, name));
    this.blade.classList.remove('is-new');
    void this.blade.offsetWidth;
    this.blade.classList.add('is-on', 'is-new');
  }

  setGuide(g: { title: string; dist: number; here: boolean } | null) {
    this.guide.hidden = !g;
    if (!g) return;
    this.guide.classList.toggle('is-here', g.here);
    text(this.guideT, g.title);
    text(this.guideS, g.here ? this.store.t('guide.here') : this.store.t('guide.m', { m: Math.max(1, Math.round(g.dist)) }));
  }

  drawMini(x: number, z: number, yaw: number, route: { x: number; z: number }[]) {
    const l = this.layout;
    if (!l || !this.plan) return;
    const ctx = this.mini.getContext('2d')!;
    const S = this.mini.width;
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#cfc6b8';
    ctx.fillRect(0, 0, S, S);
    const me = toMap(l, MINI_SCALE, x, z);
    ctx.translate(S / 2, S / 2);
    ctx.rotate(yaw);
    ctx.translate(-me.x, -me.y);
    ctx.drawImage(this.plan, 0, 0);
    drawRoute(ctx, l, MINI_SCALE, route, 4);
    ctx.restore();
    drawYou(ctx, S / 2, S / 2, 0, 11);
  }
}
