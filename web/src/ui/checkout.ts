import { ApiError, createCustomer, placeOrder, type Customer } from '../api';
import { money } from '../i18n';
import { sfx } from '../sound';
import type { SavedOrder, Store } from '../store';
import { h, icon, price, thumbImg } from './dom';
import { Panel, type AppActions } from './panels';

const PHONE = /^\+?[0-9]{9,15}$/;

// ------------------------------------------------------------------ till
export class TillPanel extends Panel {
  private run = 0;
  private scanned = 0;
  private ready = false;
  private busy = false;
  private editing = false;
  private err = h('p', { class: 'tl-err', role: 'alert' });
  private belt = h('ol', { class: 'belt scroll' });
  private sumEl = h('span');
  private stepEl = h('p', { class: 'tl-step', 'aria-live': 'polite' });
  private nEl = h('span', { class: 'num tl-n' });
  private form = h('div', { class: 'tl-pay' });
  private fields: Record<'name' | 'phone' | 'address' | 'note', HTMLInputElement> = {
    name: h('input', { class: 'field', autocomplete: 'name', maxlength: '120' }),
    phone: h('input', { class: 'field', type: 'tel', autocomplete: 'tel', inputmode: 'tel', placeholder: '+998 90 123 45 67', maxlength: '20' }),
    address: h('input', { class: 'field', autocomplete: 'street-address', maxlength: '300' }),
    note: h('input', { class: 'field', maxlength: '300' }),
  };

  constructor(
    store: Store,
    app: AppActions,
    private done: (o: SavedOrder) => void,
  ) {
    super(store, app);
    this.el = h('section', { class: 'panel drawer till', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'till.title-h', tabindex: '-1' });
  }

  get busyNow() {
    return this.busy;
  }

  // Called each time the till opens: scan the basket item by item.
  render() {
    const run = ++this.run;
    this.scanned = 0;
    this.ready = false;
    this.busy = false;
    this.editing = !this.store.customer;
    this.err.textContent = '';
    this.layout();
    const lines = this.store.lines;
    if (!lines.length) {
      this.stepEl.textContent = this.store.t('hud.tillEmpty');
      return;
    }
    this.belt.replaceChildren();
    let i = 0;
    const tick = () => {
      if (run !== this.run || !this.el.isConnected) return;
      if (i >= lines.length) {
        this.ready = true;
        this.state();
        this.renderForm();
        return;
      }
      const { p, q } = lines[i++];
      this.scanned += p.price * q;
      sfx.beep();
      this.belt.appendChild(
        h('li', { class: 'tl-line' }, thumbImg(this.store, p), h('span', null, p.name, h('small', { class: 'num' }, `${q} × ${money(p.price)}`)), h('b', { class: 'num' }, money(p.price * q))),
      );
      this.belt.scrollTop = this.belt.scrollHeight;
      this.nEl.textContent = `${i} / ${lines.length}`;
      this.state();
      setTimeout(tick, Math.max(120, 520 - lines.length * 25));
    };
    setTimeout(tick, 350);
  }

  onCart() {
    // the basket changed while the till was open: scan again
    if (!this.busy) this.render();
  }

  private layout() {
    const t = this.store.t;
    this.el.replaceChildren(
      this.head('till.title', this.nEl),
      this.belt,
      h('div', { class: 'tl-sum' }, h('span', null, t('till.total')), this.sumEl),
      this.stepEl,
      this.form,
      h('p', { class: 'demo' }, t('till.demo')),
    );
    this.form.replaceChildren();
    this.nEl.textContent = '';
    this.state();
  }

  private state() {
    const t = this.store.t;
    this.sumEl.replaceChildren(price(this.store, this.scanned, 'tl-price'));
    this.el.classList.toggle('is-ready', this.ready);
    this.el.classList.toggle('is-busy', this.busy);
    this.stepEl.textContent = this.busy ? t('till.sending') : this.ready ? t('till.ready') : this.store.count ? t('till.scanning') : t('hud.tillEmpty');
    this.form.querySelectorAll<HTMLButtonElement>('.pay').forEach((b) => (b.disabled = !this.ready || this.busy));
  }

  private renderForm() {
    const t = this.store.t;
    const c = this.store.customer;
    const f = this.fields;
    if (c && !f.name.value) {
      f.name.value = c.fullName;
      f.phone.value = c.phone;
    }
    if (!f.address.value) f.address.value = c?.address ?? '';
    const field = (key: keyof typeof f, label: string) => h('label', { class: 'tl-f' }, h('span', null, label), f[key]);
    const who = c && !this.editing
      ? h(
          'div',
          { class: 'tl-who' },
          icon('user'),
          h('span', null, h('b', null, c.fullName), h('span', null, c.phone)),
          h('button', {
            class: 'link', type: 'button', onclick: () => {
              this.editing = true;
              this.renderForm();
              f.name.focus();
            },
          }, t('till.change')),
        )
      : h('div', { class: 'tl-fields' }, field('name', t('till.name')), field('phone', t('till.phone')));
    const pay = (m: 'cash' | 'card' | 'qr', ico: string) =>
      h('button', { class: 'pay', type: 'button', 'data-m': m, onclick: () => void this.submit(m) }, icon(ico), t(`pay.${m}`));
    this.form.replaceChildren(
      h('h3', null, t('till.who')),
      who,
      h('div', { class: 'tl-fields' }, field('address', t('till.address')), field('note', t('till.note'))),
      h('h3', null, t('till.payWith')),
      h('div', { class: 'pays' }, pay('cash', 'cash'), pay('card', 'card'), pay('qr', 'qr')),
      this.err,
    );
    this.state();
    const empty = [f.name, f.phone, f.address].find((el) => el.isConnected && !el.value.trim());
    (empty ?? this.form.querySelector<HTMLElement>('.pay'))?.focus();
  }

  private fail(msg: string, el?: HTMLInputElement) {
    this.err.textContent = msg;
    sfx.deny();
    el?.focus();
  }

  private async submit(method: 'cash' | 'card' | 'qr') {
    if (!this.ready || this.busy) return;
    const t = this.store.t;
    const f = this.fields;
    const name = f.name.value.trim();
    const phone = f.phone.value.replace(/[\s()-]/g, '');
    const address = f.address.value.trim();
    if (!name) return this.fail(t('till.errName'), f.name);
    if (!PHONE.test(phone)) return this.fail(t('till.errPhone'), f.phone);
    if (!address) return this.fail(t('till.errAddress'), f.address);
    this.err.textContent = '';
    this.busy = true;
    this.state();
    const lines = this.store.lines;
    const sub = this.store.sums.sub;
    try {
      let customer = await this.customerFor(name, phone, address);
      const body = () => ({
        customerId: customer.id,
        items: lines.map(({ p, q }) => ({ productId: p.id, quantity: q })),
        deliveryAddress: address,
        note: [t(`pay.${method}`), f.note.value.trim()].filter(Boolean).join(' · '),
      });
      let order;
      try {
        order = await placeOrder(body());
      } catch (e) {
        // the saved customer no longer exists on the server (database was reset): register again
        if (e instanceof ApiError && (e.status === 400 || e.status === 404) && /customer \d+ (does not exist|not found)/i.test(e.message)) {
          this.store.knownCustomers = this.store.knownCustomers.filter((k) => k.id !== customer.id);
          this.store.setCustomer(null);
          customer = await this.customerFor(name, phone, address, true);
          order = await placeOrder(body());
        } else throw e;
      }
      sfx.cash();
      const saved: SavedOrder = { ...order, pay: t(`pay.${method}`), sub, customerName: customer.fullName, savedAt: Date.now() };
      this.store.addOrder(saved);
      this.busy = false;
      this.fields.note.value = '';
      this.store.clear();
      this.done(saved);
    } catch (e) {
      this.busy = false;
      this.state();
      const msg = e instanceof ApiError ? (e.status === 409 && /phone/i.test(e.message) ? t('till.errTaken') : e.message) : String(e);
      this.fail(msg);
    }
  }

  private async customerFor(name: string, phone: string, address: string, fresh = false): Promise<Customer> {
    const digits = phone.replace(/\D/g, '');
    const c = this.store.customer;
    if (!fresh && c && c.phone.replace(/\D/g, '') === digits) return c;
    const known = fresh ? null : this.store.findKnown(phone);
    if (known) {
      this.store.setCustomer(known);
      return known;
    }
    const made = await createCustomer({ fullName: name, phone, address });
    this.store.setCustomer(made);
    return made;
  }
}

// ------------------------------------------------------------------ receipt
export class ReceiptPanel extends Panel {
  order: SavedOrder | null = null;
  constructor(store: Store, app: AppActions) {
    super(store, app);
    this.el = h('section', { class: 'panel receipt', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rc-h', tabindex: '-1' });
  }
  render() {
    const o = this.order;
    if (!o) return;
    const { store } = this;
    const t = store.t;
    const date = new Date(o.createdAt ?? o.savedAt);
    const fmt = date.toLocaleString(store.lang === 'en' ? 'en-GB' : store.lang, { dateStyle: 'short', timeStyle: 'short' });
    const row = (a: Node | string, b: Node | string, cls = '') => h('div', { class: cls }, h('dt', null, a), h('dd', null, b));
    const saved = Math.max(0, o.sub - o.total);
    const vat = (o.total * 14) / 114;
    const paper = h(
      'article',
      { class: 'rc', tabindex: '-1' },
      h('header', null, h('h2', { id: 'rc-h' }, t('rc.store')), h('p', null, t('rc.hello'))),
      h(
        'dl',
        { class: 'rc-info' },
        row(t('rc.order'), String(o.id).padStart(6, '0')),
        row(t('rc.date'), fmt),
        row(t('rc.customer'), o.customerName),
        row(t('rc.address'), o.deliveryAddress),
      ),
      h(
        'ol',
        { class: 'rc-goods' },
        o.items.map((it) =>
          h('li', null, h('b', null, it.productName), h('dl', null, row(`${it.quantity} × ${money(it.price)}`, money(it.lineTotal)))),
        ),
      ),
      h(
        'dl',
        { class: 'rc-sums' },
        saved ? row(t('rc.sub'), money(o.sub)) : null,
        saved ? row(t('rc.saved'), `−${money(saved)}`) : null,
        row(t('rc.total'), `${money(o.total)} ${t('cur')}`, 'rc-total'),
        row(t('rc.vat'), money(vat)),
        row(t('rc.paid'), o.pay),
        row(t('rc.status'), t(`status.${o.status}`)),
      ),
      h('footer', null, h('p', { class: 'rc-demo' }, h('b', null, t('rc.thanks')), h('span', null, t('rc.back'))), barcode(o.id), h('span', { class: 'rc-stamp' }, t('rc.demo'))),
    );
    this.el.replaceChildren(
      h('div', { class: 'rc-scroll scroll' }, h('div', { class: 'rc-slot', 'aria-hidden': 'true' }), h('div', { class: 'rc-feed' }, paper)),
      h(
        'div',
        { class: 'rc-side' },
        h('p', { class: 'rc-thanks' }, t('rc.thanks')),
        h('button', { class: 'btn btn-l', type: 'button', onclick: () => this.app.close() }, icon('basket'), t('rc.again')),
        h('button', { class: 'btn btn-q', type: 'button', onclick: () => window.print() }, icon('print'), t('rc.print')),
      ),
    );
    this.focusEl = this.el.querySelector<HTMLElement>('.rc-side .btn') ?? undefined;
  }
}

// A barcode-looking stripe pattern made from the order number.
function barcode(seed: number) {
  let d = '';
  let x = 0;
  let s = (seed * 2654435761) >>> 0;
  while (x < 196) {
    const w = 1 + (s & 3) * 0.9;
    d += `M${x.toFixed(1)} 0h${w.toFixed(1)}v30h-${w.toFixed(1)}z`;
    x += w + 1.2 + ((s >> 2) & 3) * 0.8;
    s = ((s >>> 3) | (s << 29)) >>> 0;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 200 30');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'rc-bars');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', d);
  svg.appendChild(p);
  return svg;
}
