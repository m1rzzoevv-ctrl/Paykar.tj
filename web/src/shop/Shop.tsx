// Paykar.tj shop website: a regular online grocery store on the shop API.
// Pages (hash routes): home, #/c/<categoryId>, #/s/<query>, #/checkout, #/order/<id>.
import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ApiError, createCustomer, loadCatalog, placeOrder, type Customer, type Product } from '../api';
import { catName, fold, LANGS, money } from '../i18n';
import { Store, type SavedOrder } from '../store';
import { shapeOf, thumb } from '../world/textures';
import { st } from './strings';

const store = new Store();
const PHONE = /^\+?[0-9]{9,15}$/;
type Method = 'cash' | 'card' | 'qr';

// ------------------------------------------------------------------ state
function useStore(events = ['cart', 'lang', 'customer']) {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const offs = events.map((ev) => store.on(ev, bump));
    return () => offs.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events.join()]);
  return store;
}
const t = (key: string, vars?: Record<string, string | number>) => st(store.lang, key, vars);

type Route = { page: 'home' } | { page: 'cat'; id: number } | { page: 'search'; q: string } | { page: 'checkout' } | { page: 'order'; id: number };
function parse(hash: string): Route {
  const [, a, b] = hash.replace(/^#/, '').split('/');
  if (a === 'c' && b) return { page: 'cat', id: Number(b) };
  if (a === 's') return { page: 'search', q: decodeURIComponent(b ?? '') };
  if (a === 'checkout') return { page: 'checkout' };
  if (a === 'order' && b) return { page: 'order', id: Number(b) };
  return { page: 'home' };
}
function useRoute() {
  const [r, setR] = useState(() => parse(location.hash));
  useEffect(() => {
    const on = () => {
      setR(parse(location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}
const go = (hash: string) => {
  if (location.hash === hash) window.scrollTo({ top: 0, behavior: 'smooth' });
  else location.hash = hash;
};

// toasts
let toastSet: ((m: string | null) => void) | null = null;
let toastTimer = 0;
function toast(msg: string) {
  clearTimeout(toastTimer);
  toastSet?.(msg);
  toastTimer = window.setTimeout(() => toastSet?.(null), 2400);
}

const isSale = (p: Product) => !!p.oldPrice && p.oldPrice > p.price;
const pct = (p: Product) => Math.round((1 - p.price / p.oldPrice!) * 100);

function add(p: Product) {
  const why = store.add(p.id);
  if (why) toast(st(store.lang, why, { what: p.name, n: p.stock }));
}

// ------------------------------------------------------------------ icons (one even 2px line)
const PATHS: Record<string, string> = {
  basket: 'M3 9h18l-2 11H5L3 9zM8 9l4-6M16 9l-4-6M9 13v4M15 13v4',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5',
  x: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  check: 'M5 12l5 5 9-10',
  cash: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 10v4M18 10v4',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  back: 'M10 6 4 12l6 6M4 12h16',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  reload: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  tag: 'M3 12V4h8l10 10-8 8L3 12zM7.5 7.5h.01',
  truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6M9 16h3',
};
function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return (
    <svg className="i" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name] ?? ''} />
    </svg>
  );
}

function Pic({ p, cls = 'pic' }: { p: Product; cls?: string }) {
  const src = p.imageUrl || thumb(p, shapeOf(p, store.catById.get(p.categoryId)));
  return <img className={cls} src={src} alt="" loading="lazy" draggable={false} />;
}

function Money({ n, unit, cls = '' }: { n: number; unit?: 'pc' | 'kg'; cls?: string }) {
  return (
    <span className={`money ${cls}`}>
      <b>{money(n)}</b>
      <small>{unit === 'kg' ? `${t('cur')}/${t('unit.kg')}` : t('cur')}</small>
    </span>
  );
}

// ------------------------------------------------------------------ app
export function Shop() {
  const s = useStore();
  const route = useRoute();
  const [phase, setPhase] = useState<'load' | 'ok' | 'err'>('load');
  const [errMsg, setErrMsg] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  toastSet = setMsg;

  const load = async () => {
    setPhase('load');
    try {
      const c = await loadCatalog();
      store.setCatalog(c.categories, c.products);
      setPhase('ok');
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : String(e));
      setPhase('err');
    }
  };
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    document.documentElement.lang = s.lang;
  }, [s.lang]);
  useEffect(() => {
    document.body.classList.toggle('no-scroll', cartOpen);
    if (!cartOpen) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setCartOpen(false);
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [cartOpen]);

  let page: ReactNode;
  if (phase === 'load') page = <Loading />;
  else if (phase === 'err') page = <Failed detail={errMsg} retry={load} />;
  else if (route.page === 'cat') page = <CategoryPage id={route.id} />;
  else if (route.page === 'search') page = <SearchPage q={route.q} />;
  else if (route.page === 'checkout') page = <Checkout />;
  else if (route.page === 'order') page = <Done id={route.id} />;
  else page = <Home />;

  return (
    <div className="shop">
      <Header route={route} openCart={() => setCartOpen(true)} />
      {phase === 'ok' && route.page !== 'checkout' && route.page !== 'order' ? <CatNav route={route} /> : null}
      <main className="main" key={`${route.page}:${'id' in route ? route.id : ''}`}>
        {page}
      </main>
      <Footer />
      <CartDrawer open={cartOpen} close={() => setCartOpen(false)} />
      <div className="toast-box" aria-live="polite">
        {msg ? (
          <div className="toast" role="status">
            <Icon name="check" size={18} />
            {msg}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ header
function Header({ route, openCart }: { route: Route; openCart: () => void }) {
  const s = useStore();
  const [q, setQ] = useState(route.page === 'search' ? route.q : '');
  useEffect(() => {
    if (route.page !== 'search') setQ('');
  }, [route.page]);
  const n = s.count;
  const bump = useRef<HTMLButtonElement>(null);
  useEffect(
    () =>
      store.on('cart', (d) => {
        if ((d as { type?: string })?.type !== 'add' || !bump.current) return;
        bump.current.classList.remove('is-hit');
        void bump.current.offsetWidth;
        bump.current.classList.add('is-hit');
      }),
    [],
  );
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = q.trim();
    if (v) go(`#/s/${encodeURIComponent(v)}`);
  };
  return (
    <header className="top">
      <div className="top-in wrap">
        <a className="logo" href="#" onClick={(e) => (e.preventDefault(), go('#'))} aria-label="Paykar.tj">
          <span className="logo-mark" aria-hidden="true">
            <Icon name="basket" size={20} />
          </span>
          <span className="logo-word">
            Paykar<i>.tj</i>
          </span>
        </a>
        <form className="find" role="search" onSubmit={submit}>
          <Icon name="search" size={20} />
          <input type="search" value={q} placeholder={t('search.ph')} aria-label={t('search.title')} onChange={(e) => setQ(e.target.value)} />
          {q ? (
            <button type="button" className="find-x" aria-label={t('search.clear')} onClick={() => setQ('')}>
              <Icon name="x" size={18} />
            </button>
          ) : null}
          <button className="find-go" type="submit">
            {t('search.title')}
          </button>
        </form>
        <label className="lang">
          <Icon name="globe" size={18} />
          <span className="sr">{t('nav.lang')}</span>
          <select value={s.lang} onChange={(e) => store.set('lang', e.target.value as typeof s.lang)}>
            {LANGS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <button ref={bump} className={`cart-btn${n ? '' : ' is-empty'}`} type="button" onClick={openCart} aria-label={`${t('nav.cart')}: ${n}`}>
          <span className="cart-ico">
            <Icon name="basket" size={24} />
            {n ? <span className="cart-n">{n}</span> : null}
          </span>
          <span className="cart-sum">{n ? `${money(s.sums.total)} ${t('cur')}` : t('nav.cart')}</span>
        </button>
      </div>
      <div className="selv" aria-hidden="true" />
    </header>
  );
}

function CatNav({ route }: { route: Route }) {
  const s = useStore(['lang']);
  const active = route.page === 'cat' ? route.id : null;
  return (
    <nav className="cats" aria-label={t('nav.catalog')}>
      <div className="cats-in wrap">
        <a className={`cat${route.page === 'home' ? ' is-on' : ''}`} href="#" onClick={(e) => (e.preventDefault(), go('#'))}>
          {t('nav.home')}
        </a>
        {s.categories.map((c) => (
          <a key={c.id} className={`cat${active === c.id ? ' is-on' : ''}`} href={`#/c/${c.id}`} style={{ '--c': s.colorOf.get(c.id) } as CSSProperties}>
            <i />
            {catName(c, s.lang)}
          </a>
        ))}
      </div>
    </nav>
  );
}

// ------------------------------------------------------------------ home
function Home() {
  const s = useStore(['lang', 'cart']);
  const offers = s.products.filter(isSale).sort((a, b) => pct(b) - pct(a));
  return (
    <>
      <Hero offers={offers} />
      {offers.length ? (
        <section className="sec wrap">
          <div className="sec-h">
            <div>
              <h2>{t('sec.offers')}</h2>
              <p>{t('sec.offersSub')}</p>
            </div>
          </div>
          <Grid items={offers} />
        </section>
      ) : null}
      {s.categories.map((c) => {
        const items = s.products.filter((p) => p.categoryId === c.id);
        return (
          <section className="sec wrap" key={c.id}>
            <div className="sec-h">
              <div>
                <h2>
                  <i className="sec-dot" style={{ background: s.colorOf.get(c.id) }} />
                  {catName(c, s.lang)}
                </h2>
                <p>{t('cat.count', { n: items.length })}</p>
              </div>
              {items.length > 4 ? (
                <a className="more" href={`#/c/${c.id}`}>
                  {t('sec.all')}
                  <Icon name="right" size={18} />
                </a>
              ) : null}
            </div>
            <Grid items={items.slice(0, 4)} />
          </section>
        );
      })}
    </>
  );
}

function Hero({ offers }: { offers: Product[] }) {
  const s = useStore(['lang']);
  const show = (offers.length >= 3 ? offers : [...offers, ...s.products.filter((p) => !isSale(p))]).slice(0, 3);
  const first = s.categories[0];
  return (
    <section className="hero wrap">
      <div className="hero-copy">
        <h1>{t('hero.title')}</h1>
        <p>{t('hero.text')}</p>
        <div className="hero-acts">
          {first ? (
            <a className="btn btn-l" href={`#/c/${first.id}`}>
              {t('hero.cta')}
              <Icon name="right" size={20} />
            </a>
          ) : null}
        </div>
        <ul className="hero-facts">
          <li>
            <Icon name="tag" size={20} />
            {t('cat.count', { n: s.products.length })}
          </li>
          <li>
            <Icon name="truck" size={20} />
            {t('co.delivery')}
          </li>
          <li>
            <Icon name="cash" size={20} />
            {`${t('pay.cash')} · ${t('pay.card')} · ${t('pay.qr')}`}
          </li>
        </ul>
      </div>
      <div className="hero-cloth">
        <div className="hero-plate">
          <p className="hero-badge">
            <Icon name="tag" size={16} />
            {t('hero.badge')}
          </p>
          <ul className="hero-list">
            {show.map((p) => (
              <li key={p.id}>
                <Pic p={p} cls="hero-pic" />
                <span className="hero-what">
                  <b>{p.name}</b>
                  <span>{[p.brand, p.size].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="hero-cost">
                  {isSale(p) ? <em>−{pct(p)}%</em> : null}
                  <Money n={p.price} unit={p.unit} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ lists
function Grid({ items }: { items: Product[] }) {
  return (
    <ul className="grid">
      {items.map((p, i) => (
        <li key={p.id} style={{ '--i': Math.min(i, 12) } as CSSProperties}>
          <ProductCard p={p} />
        </li>
      ))}
    </ul>
  );
}

function ProductCard({ p }: { p: Product }) {
  const s = useStore(['cart', 'lang']);
  const q = s.qty(p.id);
  const sale = isSale(p);
  const out = p.stock <= 0;
  const cat = s.catById.get(p.categoryId);
  return (
    <article className={`pc${sale ? ' is-sale' : ''}${out ? ' is-out' : ''}`}>
      <div className="pc-pic">
        <Pic p={p} />
        {sale ? <span className="pc-off">−{pct(p)}%</span> : null}
        <span className="pc-cat" style={{ '--c': s.colorOf.get(p.categoryId) } as CSSProperties}>
          {catName(cat, s.lang)}
        </span>
      </div>
      <div className="pc-body">
        <div className="pc-cost">
          <Money n={p.price} unit={p.unit} cls={sale ? 'is-sale' : ''} />
          {sale ? <s>{money(p.oldPrice!)}</s> : null}
        </div>
        <h3 className="pc-name">{p.name}</h3>
        <p className="pc-meta">{[p.brand, p.size].filter(Boolean).join(' · ') || '\u00a0'}</p>
        <div className="pc-act">
          {out ? (
            <span className="pc-none">{t('card.out')}</span>
          ) : q ? (
            <Stepper p={p} q={q} />
          ) : (
            <button className="btn btn-add" type="button" onClick={() => add(p)}>
              <Icon name="plus" size={18} />
              {t('card.add')}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function Stepper({ p, q, small = false }: { p: Product; q: number; small?: boolean }) {
  const label = p.unit === 'kg' ? `${q} ${t('unit.kg')}` : String(q);
  return (
    <div className={`step${small ? ' is-small' : ''}`}>
      <button type="button" onClick={() => store.remove(p.id)} aria-label={t('card.less')}>
        <Icon name="minus" size={18} />
      </button>
      <span className="step-n" aria-live="polite">
        {label}
      </span>
      <button type="button" onClick={() => add(p)} disabled={q >= p.stock} aria-label={t('card.more')}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

type Sort = 'name' | 'cheap' | 'dear' | 'sale';
function sortItems(items: Product[], sort: Sort) {
  const a = [...items];
  if (sort === 'cheap') a.sort((x, y) => x.price - y.price);
  else if (sort === 'dear') a.sort((x, y) => y.price - x.price);
  else if (sort === 'sale') a.sort((x, y) => Number(isSale(y)) - Number(isSale(x)) || x.name.localeCompare(y.name));
  else a.sort((x, y) => x.name.localeCompare(y.name));
  return a;
}

function Listing({ title, sub, color, items }: { title: string; sub: string; color?: string; items: Product[] }) {
  const [sort, setSort] = useState<Sort>('name');
  const list = useMemo(() => sortItems(items, sort), [items, sort]);
  return (
    <section className="sec wrap page-top">
      <div className="sec-h">
        <div>
          <h1 className="page-h">
            {color ? <i className="sec-dot" style={{ background: color }} /> : null}
            {title}
          </h1>
          <p>{sub}</p>
        </div>
        {items.length > 1 ? (
          <label className="sort">
            <span>{t('sort.label')}</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="name">{t('sort.name')}</option>
              <option value="cheap">{t('sort.cheap')}</option>
              <option value="dear">{t('sort.dear')}</option>
              <option value="sale">{t('sort.sale')}</option>
            </select>
          </label>
        ) : null}
      </div>
      {list.length ? (
        <Grid items={list} />
      ) : (
        <div className="empty">
          <Icon name="search" size={40} />
          <p>{t('search.none')}</p>
          <a className="btn btn-q" href="#">
            {t('nav.home')}
          </a>
        </div>
      )}
    </section>
  );
}

function CategoryPage({ id }: { id: number }) {
  const s = useStore(['lang']);
  const c = s.catById.get(id);
  const items = useMemo(() => s.products.filter((p) => p.categoryId === id), [s.products, id]);
  return <Listing title={catName(c, s.lang) || t('nav.catalog')} sub={t('cat.count', { n: items.length })} color={s.colorOf.get(id)} items={items} />;
}

function SearchPage({ q }: { q: string }) {
  const s = useStore(['lang']);
  const items = useMemo(() => {
    const f = fold(q);
    if (!f) return s.products;
    return s.products.filter((p) => {
      const cat = s.catById.get(p.categoryId);
      return fold(`${p.name} ${p.brand} ${p.size} ${cat?.nameUz ?? ''} ${cat?.nameRu ?? ''} ${cat?.nameEn ?? ''} ${catName(cat, s.lang)}`).includes(f);
    });
  }, [q, s.products, s.lang, s.catById]);
  return <Listing title={t('search.for', { q })} sub={t('search.found', { n: items.length })} items={items} />;
}

// ------------------------------------------------------------------ cart
function CartDrawer({ open, close }: { open: boolean; close: () => void }) {
  const s = useStore();
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) box.current?.focus();
  }, [open]);
  const lines = s.lines;
  const { total, sub, saved } = s.sums;
  return (
    <>
      <div className={`scrim${open ? ' is-on' : ''}`} onClick={close} />
      <aside ref={box} className={`drawer${open ? ' is-open' : ''}`} role="dialog" aria-modal="true" aria-label={t('cart.title')} tabIndex={-1} aria-hidden={!open}>
        <header className="dr-h">
          <div>
            <h2>{t('cart.title')}</h2>
            {lines.length ? <p>{t('cart.items', { n: s.count })}</p> : null}
          </div>
          <button className="x" type="button" onClick={close} aria-label={t('close')}>
            <Icon name="x" />
          </button>
        </header>
        <div className="selv" aria-hidden="true" />
        {lines.length ? (
          <>
            <ul className="dr-list">
              {lines.map(({ p, q }) => (
                <li key={p.id} className="ln">
                  <Pic p={p} cls="ln-pic" />
                  <div className="ln-what">
                    <b>{p.name}</b>
                    <span>
                      <Money n={p.price} unit={p.unit} cls="is-xs" />
                      {isSale(p) ? <s>{money(p.oldPrice!)}</s> : null}
                    </span>
                    <div className="ln-row">
                      <Stepper p={p} q={q} small />
                      <button className="ln-del" type="button" onClick={() => store.remove(p.id, q)} aria-label={`${t('cart.remove')}: ${p.name}`}>
                        <Icon name="trash" size={18} />
                      </button>
                    </div>
                  </div>
                  <span className="ln-sum">{money(p.price * q)}</span>
                </li>
              ))}
            </ul>
            <footer className="dr-f">
              <dl>
                {saved > 0 ? (
                  <>
                    <div>
                      <dt>{t('basket.sub')}</dt>
                      <dd>{money(sub)}</dd>
                    </div>
                    <div className="is-saved">
                      <dt>{t('basket.saved')}</dt>
                      <dd>−{money(saved)}</dd>
                    </div>
                  </>
                ) : null}
                <div className="is-total">
                  <dt>{t('basket.total')}</dt>
                  <dd>
                    <Money n={total} />
                  </dd>
                </div>
              </dl>
              <a className="btn btn-l btn-w" href="#/checkout" onClick={close}>
                {t('cart.go')}
                <Icon name="right" size={20} />
              </a>
              <button className="link" type="button" onClick={() => store.clear()}>
                <Icon name="trash" size={18} />
                {t('basket.clear')}
              </button>
            </footer>
          </>
        ) : (
          <div className="dr-empty">
            <span className="dr-empty-i">
              <Icon name="basket" size={40} />
            </span>
            <h3>{t('basket.empty')}</h3>
            <p>{t('cart.emptyHint')}</p>
            <button className="btn" type="button" onClick={close}>
              {t('cart.shop')}
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

// ------------------------------------------------------------------ checkout
const draft = { name: '', phone: '', address: '', note: '' };

function Checkout() {
  const s = useStore();
  const [fields, setFields] = useState(() => {
    const c = store.customer;
    return { name: draft.name || c?.fullName || '', phone: draft.phone || c?.phone || '', address: draft.address || c?.address || '', note: draft.note };
  });
  const [method, setMethod] = useState<Method>('cash');
  const [err, setErr] = useState<{ msg: string; field?: keyof typeof fields } | null>(null);
  const [busy, setBusy] = useState(false);
  const refs = { name: useRef<HTMLInputElement>(null), phone: useRef<HTMLInputElement>(null), address: useRef<HTMLInputElement>(null), note: useRef<HTMLInputElement>(null) };
  const lines = s.lines;
  const { total, sub, saved } = s.sums;

  const change = (k: keyof typeof fields, v: string) => {
    draft[k] = v;
    setFields((f) => ({ ...f, [k]: v }));
    if (err?.field === k) setErr(null);
  };
  const fail = (msg: string, field?: keyof typeof fields) => {
    setErr({ msg, field });
    if (field) refs[field].current?.focus();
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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !lines.length) return;
    const name = fields.name.trim();
    const phone = fields.phone.replace(/[\s()-]/g, '');
    const address = fields.address.trim();
    if (!name) return fail(t('till.errName'), 'name');
    if (!PHONE.test(phone)) return fail(t('till.errPhone'), 'phone');
    if (!address) return fail(t('till.errAddress'), 'address');
    setErr(null);
    setBusy(true);
    const subNow = store.sums.sub;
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
        // the saved customer is gone from the server (database was reset): register again
        if (ex instanceof ApiError && (ex.status === 400 || ex.status === 404) && /customer \d+ (does not exist|not found)/i.test(ex.message)) {
          store.knownCustomers = store.knownCustomers.filter((k) => k.id !== customer.id);
          store.setCustomer(null);
          customer = await customerFor(name, phone, address, true);
          order = await placeOrder(body());
        } else throw ex;
      }
      const saved: SavedOrder = { ...order, pay: t(`pay.${method}`), sub: subNow, customerName: customer.fullName, savedAt: Date.now() };
      store.addOrder(saved);
      draft.note = '';
      store.clear();
      go(`#/order/${order.id}`);
    } catch (ex) {
      setBusy(false);
      fail(ex instanceof ApiError ? (ex.status === 409 && /phone/i.test(ex.message) ? t('till.errTaken') : ex.message) : String(ex));
    }
  };

  if (!lines.length)
    return (
      <section className="wrap page-top">
        <div className="empty">
          <Icon name="basket" size={40} />
          <p>{t('co.empty')}</p>
          <a className="btn" href="#">
            {t('cart.shop')}
          </a>
        </div>
      </section>
    );

  const field = (k: keyof typeof fields, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <label className={`fld${err?.field === k ? ' is-bad' : ''}`}>
      <span>{label}</span>
      <input ref={refs[k]} value={fields[k]} onChange={(e) => change(k, e.target.value)} aria-invalid={err?.field === k} {...extra} />
      {hint ? <small>{hint}</small> : null}
    </label>
  );
  const pay = (m: Method, ico: string, label: string) => (
    <label className={`pay${method === m ? ' is-on' : ''}`}>
      <input type="radio" name="pay" value={m} checked={method === m} onChange={() => setMethod(m)} />
      <Icon name={ico} size={24} />
      <span>
        <b>{t(`pay.${m}`)}</b>
        <small>{label}</small>
      </span>
      <i className="pay-dot" aria-hidden="true" />
    </label>
  );

  return (
    <section className="wrap page-top">
      <a className="back" href="#">
        <Icon name="back" size={18} />
        {t('co.back')}
      </a>
      <h1 className="page-h">{t('co.title')}</h1>
      <form className="co" onSubmit={submit} noValidate>
        <div className="co-main">
          <fieldset className="box">
            <legend>{t('co.contacts')}</legend>
            <div className="fld-row">
              {field('name', t('till.name'), { autoComplete: 'name' })}
              {field('phone', t('till.phone'), { type: 'tel', inputMode: 'tel', autoComplete: 'tel' }, t('co.phoneHint'))}
            </div>
          </fieldset>
          <fieldset className="box">
            <legend>{t('co.delivery')}</legend>
            {field('address', t('till.address'), { autoComplete: 'street-address' })}
            {field('note', t('till.note'))}
          </fieldset>
          <fieldset className="box">
            <legend>{t('co.pay')}</legend>
            <div className="pays">
              {pay('cash', 'cash', t('co.payCash'))}
              {pay('card', 'card', t('co.payCard'))}
              {pay('qr', 'qr', t('co.payQr'))}
            </div>
          </fieldset>
        </div>
        <aside className="co-side">
          <div className="box sum">
            <h2>{t('co.summary')}</h2>
            <ul className="sum-list">
              {lines.map(({ p, q }) => (
                <li key={p.id}>
                  <Pic p={p} cls="sum-pic" />
                  <span>
                    {p.name}
                    <small>{`${q}${p.unit === 'kg' ? ' ' + t('unit.kg') : ''} × ${money(p.price)}`}</small>
                  </span>
                  <b>{money(p.price * q)}</b>
                </li>
              ))}
            </ul>
            <dl>
              {saved > 0 ? (
                <>
                  <div>
                    <dt>{t('basket.sub')}</dt>
                    <dd>{money(sub)}</dd>
                  </div>
                  <div className="is-saved">
                    <dt>{t('basket.saved')}</dt>
                    <dd>−{money(saved)}</dd>
                  </div>
                </>
              ) : null}
              <div className="is-total">
                <dt>{t('basket.total')}</dt>
                <dd>
                  <Money n={total} />
                </dd>
              </div>
            </dl>
            {err ? (
              <p className="err" role="alert">
                {err.msg}
              </p>
            ) : null}
            <button className="btn btn-l btn-w" type="submit" disabled={busy}>
              {busy ? t('co.sending') : t('co.place')}
            </button>
            <p className="note">{t('foot.demo')}</p>
          </div>
        </aside>
      </form>
    </section>
  );
}

// ------------------------------------------------------------------ order placed
function Done({ id }: { id: number }) {
  const s = useStore();
  const o = s.orders.find((x) => x.id === id);
  if (!o)
    return (
      <section className="wrap page-top">
        <div className="empty">
          <Icon name="receipt" size={40} />
          <p>{t('done.text', { id })}</p>
          <a className="btn" href="#">
            {t('done.more')}
          </a>
        </div>
      </section>
    );
  const date = new Date(o.createdAt ?? o.savedAt);
  return (
    <section className="wrap page-top done">
      <div className="done-head">
        <span className="done-i">
          <Icon name="check" size={36} />
        </span>
        <h1 className="page-h">{t('done.title')}</h1>
        <p>{t('done.text', { id: String(o.id).padStart(6, '0') })}</p>
      </div>
      <div className="box done-card">
        <div className="selv" aria-hidden="true" />
        <dl className="done-info">
          <div>
            <dt>{t('rc.order')}</dt>
            <dd>{String(o.id).padStart(6, '0')}</dd>
          </div>
          <div>
            <dt>{t('rc.date')}</dt>
            <dd>{date.toLocaleString(s.lang === 'en' ? 'en-GB' : 'ru-RU', { dateStyle: 'medium', timeStyle: 'short' })}</dd>
          </div>
          <div>
            <dt>{t('rc.customer')}</dt>
            <dd>{o.customerName}</dd>
          </div>
          <div>
            <dt>{t('rc.address')}</dt>
            <dd>{o.deliveryAddress}</dd>
          </div>
          <div>
            <dt>{t('rc.paid')}</dt>
            <dd>{o.pay}</dd>
          </div>
          <div>
            <dt>{t('rc.status')}</dt>
            <dd>
              <span className="badge">{t(`status.${o.status}`)}</span>
            </dd>
          </div>
        </dl>
        <ul className="sum-list">
          {o.items.map((it, i) => (
            <li key={i}>
              <span>
                {it.productName}
                <small>{`${it.quantity} × ${money(it.price)}`}</small>
              </span>
              <b>{money(it.lineTotal)}</b>
            </li>
          ))}
        </ul>
        <dl>
          {o.sub > o.total ? (
            <div className="is-saved">
              <dt>{t('basket.saved')}</dt>
              <dd>−{money(o.sub - o.total)}</dd>
            </div>
          ) : null}
          <div className="is-total">
            <dt>{t('basket.total')}</dt>
            <dd>
              <Money n={o.total} />
            </dd>
          </div>
        </dl>
      </div>
      <div className="done-acts">
        <a className="btn btn-l" href="#">
          {t('done.more')}
        </a>
        <button className="btn btn-q btn-l" type="button" onClick={() => print()}>
          <Icon name="receipt" size={20} />
          {t('rc.print')}
        </button>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ states and footer
function Loading() {
  return (
    <section className="wrap page-top" aria-busy="true">
      <div className="skel skel-hero" />
      <ul className="grid">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="skel skel-card" style={{ '--i': i } as CSSProperties} />
        ))}
      </ul>
      <p className="sr">{t('loading')}</p>
    </section>
  );
}

function Failed({ detail, retry }: { detail: string; retry: () => void }) {
  return (
    <section className="wrap page-top">
      <div className="empty is-err" role="alert">
        <Icon name="reload" size={40} />
        <h2>{t('err.title')}</h2>
        <p>{t('err.why')}</p>
        <button className="btn" type="button" onClick={retry}>
          {t('err.retry')}
        </button>
        <code>{detail}</code>
      </div>
    </section>
  );
}

function Footer() {
  const s = useStore(['lang']);
  return (
    <footer className="foot">
      <div className="selv" aria-hidden="true" />
      <div className="foot-in wrap">
        <div>
          <p className="logo-word">
            Paykar<i>.tj</i>
          </p>
          <p className="foot-about">{t('foot.about')}</p>
        </div>
        <ul className="foot-cats">
          {s.categories.slice(0, 8).map((c) => (
            <li key={c.id}>
              <a href={`#/c/${c.id}`}>{catName(c, s.lang)}</a>
            </li>
          ))}
        </ul>
        <p className="foot-demo">{t('foot.demo')}</p>
      </div>
    </footer>
  );
}
