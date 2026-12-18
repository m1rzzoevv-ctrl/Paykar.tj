import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError, createCustomer, placeOrder, type Customer } from '../api';
import { money } from '../i18n';
import { sfx } from '../sound';
import type { SavedOrder } from '../store';
import { Icon, Price, Thumb, useEngine, useSnap, useStore } from './common';
import { Head, Sheet } from './Sheet';

const PHONE = /^\+?[0-9]{9,15}$/;
type Method = 'cash' | 'card' | 'qr';
type FieldName = 'name' | 'phone' | 'address' | 'note';

// what was typed stays when the till is closed and opened again
const draft: Record<FieldName, string> = { name: '', phone: '', address: '', note: '' };

// ------------------------------------------------------------------ till
export function TillPanel() {
  return (
    <Sheet name="till" cls="drawer till" label="till.title-h">
      <TillBody />
    </Sheet>
  );
}

function TillBody() {
  const e = useEngine();
  const store = useStore();
  const t = store.t;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(!store.customer);
  const [fields, setFields] = useState(() => {
    const c = store.customer;
    if (c && !draft.name) {
      draft.name = c.fullName;
      draft.phone = c.phone;
    }
    if (!draft.address) draft.address = c?.address ?? '';
    return { ...draft };
  });
  const refs = { name: useRef<HTMLInputElement>(null), phone: useRef<HTMLInputElement>(null), address: useRef<HTMLInputElement>(null), note: useRef<HTMLInputElement>(null) };
  const payRef = useRef<HTMLButtonElement>(null);
  const beltRef = useRef<HTMLOListElement>(null);

  // the belt scans the basket item by item; it starts again if the basket changes
  const cartKey = store.lines.map(({ p, q }) => `${p.id}x${q}`).join(',');
  const lines = useMemo(() => store.lines, [cartKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [scanned, setScanned] = useState(0);
  const busyRef = useRef(false);
  useEffect(() => {
    if (busyRef.current) return;
    setScanned(0);
    if (!lines.length) return;
    let i = 0;
    let id = 0;
    const tick = () => {
      if (i >= lines.length) return;
      i++;
      sfx.beep();
      setScanned(i);
      id = window.setTimeout(tick, Math.max(120, 520 - lines.length * 25));
    };
    id = window.setTimeout(tick, 350);
    return () => clearTimeout(id);
  }, [lines]);
  const ready = lines.length > 0 && scanned >= lines.length;
  const sum = lines.slice(0, scanned).reduce((a, { p, q }) => a + p.price * q, 0);
  useEffect(() => {
    if (beltRef.current) beltRef.current.scrollTop = beltRef.current.scrollHeight;
  }, [scanned]);

  // when the scan ends, focus the first empty field, or the first way to pay
  const showWho = !!store.customer && !editing;
  useEffect(() => {
    if (!ready) return;
    const empty = (['name', 'phone', 'address'] as const).find((k) => refs[k].current && !refs[k].current!.value.trim());
    (empty ? refs[empty].current : payRef.current)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, showWho]);

  const setBusyBoth = (b: boolean) => {
    busyRef.current = b;
    e.tillBusy = b;
    setBusy(b);
  };
  useEffect(() => () => void (e.tillBusy = false), [e]);

  const change = (k: FieldName, v: string) => {
    draft[k] = v;
    setFields((f) => ({ ...f, [k]: v }));
  };
  const fail = (msg: string, k?: FieldName) => {
    setErr(msg);
    sfx.deny();
    if (k) refs[k].current?.focus();
  };

  const customerFor = async (name: string, phone: string, address: string, fresh = false): Promise<Customer> => {
    const digits = phone.replace(/\D/g, '');
    const c = store.customer;
    if (!fresh && c && c.phone.replace(/\D/g, '') === digits) return c;
    const known = fresh ? null : store.findKnown(phone);
    if (known) {
      store.setCustomer(known);
      return known;
    }
    const made = await createCustomer({ fullName: name, phone, address });
    store.setCustomer(made);
    return made;
  };

  const submit = async (method: Method) => {
    if (!ready || busyRef.current) return;
    const name = fields.name.trim();
    const phone = fields.phone.replace(/[\s()-]/g, '');
    const address = fields.address.trim();
    if (!name) return fail(t('till.errName'), 'name');
    if (!PHONE.test(phone)) return fail(t('till.errPhone'), 'phone');
    if (!address) return fail(t('till.errAddress'), 'address');
    setErr('');
    setBusyBoth(true);
    const sub = store.sums.sub;
    try {
      let customer = await customerFor(name, phone, address);
      const body = () => ({
        customerId: customer.id,
        items: lines.map(({ p, q }) => ({ productId: p.id, quantity: q })),
        deliveryAddress: address,
        note: [t(`pay.${method}`), fields.note.trim()].filter(Boolean).join(' · '),
      });
      let order;
      try {
        order = await placeOrder(body());
      } catch (ex) {
        // the saved customer no longer exists on the server (database was reset): register again
        if (ex instanceof ApiError && (ex.status === 400 || ex.status === 404) && /customer \d+ (does not exist|not found)/i.test(ex.message)) {
          store.knownCustomers = store.knownCustomers.filter((k) => k.id !== customer.id);
          store.setCustomer(null);
          customer = await customerFor(name, phone, address, true);
          order = await placeOrder(body());
        } else throw ex;
      }
      sfx.cash();
      const saved: SavedOrder = { ...order, pay: t(`pay.${method}`), sub, customerName: customer.fullName, savedAt: Date.now() };
      store.addOrder(saved);
      draft.note = '';
      setBusyBoth(false);
      store.clear();
      e.showReceipt(saved);
    } catch (ex) {
      setBusyBoth(false);
      const msg = ex instanceof ApiError ? (ex.status === 409 && /phone/i.test(ex.message) ? t('till.errTaken') : ex.message) : String(ex);
      fail(msg);
    }
  };

  const field = (k: FieldName, label: string, extra: Record<string, string> = {}) => (
    <label className="tl-f" key={k}>
      <span>{label}</span>
      <input ref={refs[k]} className="field" value={fields[k]} onChange={(ev) => change(k, ev.target.value)} {...extra} />
    </label>
  );
  const pay = (m: Method, ico: string) => (
    <button ref={m === 'cash' ? payRef : undefined} className="pay" type="button" data-m={m} disabled={!ready || busy} onClick={() => void submit(m)}>
      <Icon name={ico} />
      {t(`pay.${m}`)}
    </button>
  );
  const c = store.customer;
  const step = busy ? t('till.sending') : ready ? t('till.ready') : store.count ? t('till.scanning') : t('hud.tillEmpty');

  return (
    <div className={`till-in${ready ? ' is-ready' : ''}${busy ? ' is-busy' : ''}`} style={{ display: 'contents' }}>
      <Head titleKey="till.title" sub={lines.length && scanned ? <span className="num tl-n">{`${scanned} / ${lines.length}`}</span> : null} />
      <ol className="belt scroll" ref={beltRef}>
        {lines.slice(0, scanned).map(({ p, q }) => (
          <li className="tl-line" key={p.id}>
            <Thumb p={p} />
            <span>
              {p.name}
              <small className="num">{`${q} × ${money(p.price)}`}</small>
            </span>
            <b className="num">{money(p.price * q)}</b>
          </li>
        ))}
      </ol>
      <div className="tl-sum">
        <span>{t('till.total')}</span>
        <span>
          <Price n={sum} cls="tl-price" />
        </span>
      </div>
      <p className="tl-step" aria-live="polite">
        {step}
      </p>
      <div className="tl-pay">
        {ready ? (
          <>
            <h3>{t('till.who')}</h3>
            {showWho && c ? (
              <div className="tl-who">
                <Icon name="user" />
                <span>
                  <b>{c.fullName}</b>
                  <span>{c.phone}</span>
                </span>
                <button className="link" type="button" onClick={() => setEditing(true)}>
                  {t('till.change')}
                </button>
              </div>
            ) : (
              <div className="tl-fields">
                {field('name', t('till.name'), { autoComplete: 'name', maxLength: '120' })}
                {field('phone', t('till.phone'), { type: 'tel', autoComplete: 'tel', inputMode: 'tel', placeholder: '+992 90 123 45 67', maxLength: '20' })}
              </div>
            )}
            <div className="tl-fields">
              {field('address', t('till.address'), { autoComplete: 'street-address', maxLength: '300' })}
              {field('note', t('till.note'), { maxLength: '300' })}
            </div>
            <h3>{t('till.payWith')}</h3>
            <div className="pays">
              {pay('cash', 'cash')}
              {pay('card', 'card')}
              {pay('qr', 'qr')}
            </div>
            <p className="tl-err" role="alert">
              {err}
            </p>
          </>
        ) : null}
      </div>
      <p className="demo">{t('till.demo')}</p>
    </div>
  );
}

// ------------------------------------------------------------------ receipt
export function ReceiptPanel() {
  return (
    <Sheet name="receipt" cls="receipt" label="rc-h">
      <ReceiptBody />
    </Sheet>
  );
}

function ReceiptBody() {
  const e = useEngine();
  const o = useSnap().receipt;
  const store = useStore(['lang']);
  if (!o) return null;
  const t = store.t;
  const date = new Date(o.createdAt ?? o.savedAt);
  const fmt = date.toLocaleString(store.lang === 'en' ? 'en-GB' : store.lang, { dateStyle: 'short', timeStyle: 'short' });
  const row = (a: ReactNode, b: ReactNode, cls = '', key?: string) => (
    <div className={cls || undefined} key={key}>
      <dt>{a}</dt>
      <dd>{b}</dd>
    </div>
  );
  const saved = Math.max(0, o.sub - o.total);
  const vat = (o.total * 14) / 114;
  return (
    <>
      <div className="rc-scroll scroll">
        <div className="rc-slot" aria-hidden="true" />
        <div className="rc-feed">
          <article className="rc" tabIndex={-1}>
            <header>
              <h2 id="rc-h">{t('rc.store')}</h2>
              <p>{t('rc.hello')}</p>
            </header>
            <dl className="rc-info">
              {row(t('rc.order'), String(o.id).padStart(6, '0'))}
              {row(t('rc.date'), fmt)}
              {row(t('rc.customer'), o.customerName)}
              {row(t('rc.address'), o.deliveryAddress)}
            </dl>
            <ol className="rc-goods">
              {o.items.map((it, i) => (
                <li key={i}>
                  <b>{it.productName}</b>
                  <dl>{row(`${it.quantity} × ${money(it.price)}`, money(it.lineTotal))}</dl>
                </li>
              ))}
            </ol>
            <dl className="rc-sums">
              {saved ? row(t('rc.sub'), money(o.sub), '', 'sub') : null}
              {saved ? row(t('rc.saved'), `−${money(saved)}`, '', 'saved') : null}
              {row(t('rc.total'), `${money(o.total)} ${t('cur')}`, 'rc-total', 'total')}
              {row(t('rc.vat'), money(vat), '', 'vat')}
              {row(t('rc.paid'), o.pay, '', 'paid')}
              {row(t('rc.status'), t(`status.${o.status}`), '', 'status')}
            </dl>
            <footer>
              <p className="rc-demo">
                <b>{t('rc.thanks')}</b>
                <span>{t('rc.back')}</span>
              </p>
              <Barcode seed={o.id} />
              <span className="rc-stamp">{t('rc.demo')}</span>
            </footer>
          </article>
        </div>
      </div>
      <div className="rc-side">
        <p className="rc-thanks">{t('rc.thanks')}</p>
        <button className="btn btn-l" type="button" data-focus onClick={e.close}>
          <Icon name="basket" />
          {t('rc.again')}
        </button>
        <button className="btn btn-q" type="button" onClick={() => window.print()}>
          <Icon name="print" />
          {t('rc.print')}
        </button>
      </div>
    </>
  );
}

// A barcode-looking stripe pattern made from the order number.
function Barcode({ seed }: { seed: number }) {
  let d = '';
  let x = 0;
  let s = (seed * 2654435761) >>> 0;
  while (x < 196) {
    const w = 1 + (s & 3) * 0.9;
    d += `M${x.toFixed(1)} 0h${w.toFixed(1)}v30h-${w.toFixed(1)}z`;
    x += w + 1.2 + ((s >> 2) & 3) * 0.8;
    s = ((s >>> 3) | (s << 29)) >>> 0;
  }
  return (
    <svg viewBox="0 0 200 30" preserveAspectRatio="none" className="rc-bars" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
