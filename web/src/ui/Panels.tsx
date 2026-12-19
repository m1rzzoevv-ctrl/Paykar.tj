import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Product } from '../api';
import { catName, fold, money } from '../i18n';
import { drawRoute, drawYou, faceRect, renderPlan, toMap } from '../world/map2d';
import { Icon, isSale, Kbd, Price, Thumb, useEngine, useSnap, useStore } from './common';
import { Head, Sheet } from './Sheet';
import { LangSwitch } from './Title';
import { toast } from './toast';

const cssVar = (o: Record<string, string>) => o as CSSProperties;

// ------------------------------------------------------------------ basket
export function BasketPanel() {
  return (
    <Sheet name="basket" cls="drawer basket" label="basket.title-h">
      <BasketBody />
    </Sheet>
  );
}

function BasketBody() {
  const e = useEngine();
  const store = useStore();
  const t = store.t;
  const lines = store.lines;
  const n = store.count;
  const { total, sub, saved } = store.sums;
  if (!lines.length) {
    const offers = store.products.filter((p) => isSale(p) && p.stock > 0).slice(0, 6);
    return (
      <>
        <Head titleKey="basket.title" />
        <div className="bk-body scroll">
          <div className="bk-empty">
            <div className="bk-blank tk">
              <span className="bk-zero">
                <Price n={0} />
              </span>
              <b>{t('basket.empty')}</b>
            </div>
            <p>{t('basket.emptyHint')}</p>
            {offers.length ? <h3>{t('basket.offers')}</h3> : null}
            {offers.length ? (
              <ul className="bk-offers">
                {offers.map((p) => (
                  <li key={p.id}>
                    <button className="bk-offer" type="button" onClick={() => e.routeTo({ kind: 'product', id: p.id })}>
                      <Thumb p={p} />
                      <span>
                        <b>{p.name}</b>
                        <span className="num">
                          {`${money(p.price)} `}
                          <s>{money(p.oldPrice!)}</s>
                        </span>
                      </span>
                      <Icon name="way" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <Head titleKey="basket.title" sub={t('basket.n', { n })} />
      <div className="bk-body scroll">
        <ul className="bk-list">
          {lines.map(({ p, q }, i) => (
            <BasketLine key={p.id} p={p} q={q} i={i} />
          ))}
        </ul>
      </div>
      <footer className="bk-foot">
        <dl>
          {saved > 0 ? (
            <div>
              <dt>{t('basket.sub')}</dt>
              <dd className="num">{money(sub)}</dd>
            </div>
          ) : null}
          {saved > 0 ? (
            <div className="bk-saved">
              <dt>{t('basket.saved')}</dt>
              <dd className="num">{`−${money(saved)}`}</dd>
            </div>
          ) : null}
          <div className="bk-total">
            <dt>{t('basket.total')}</dt>
            <dd>
              <Price n={total} cls="bk-sum" />
            </dd>
          </div>
        </dl>
        <button className="btn btn-l" type="button" data-focus onClick={() => e.routeTo({ kind: 'tills' })}>
          <Icon name="way" />
          {t('basket.route')}
        </button>
        <div className="bk-links">
          <button className="link" type="button" onClick={() => e.open('till')}>
            <Icon name="till" />
            {t('basket.pay')}
          </button>
          <button className="link" type="button" onClick={() => store.clear()}>
            <Icon name="trash" />
            {t('basket.clear')}
          </button>
        </div>
      </footer>
    </>
  );
}

function BasketLine({ p, q, i }: { p: Product; q: number; i: number }) {
  const store = useEngine().store;
  const t = store.t;
  const kg = p.unit === 'kg';
  return (
    <li className="bk-line rise" style={cssVar({ '--i': String(Math.min(i, 12)) })}>
      <Thumb p={p} />
      <div className="bk-what">
        <b>{p.name}</b>
        <span className="bk-meta">{[p.brand, p.size].filter(Boolean).join(', ')}</span>
        <span className="bk-each num">
          {`${money(p.price)} ${t('cur')}${kg ? `/${t('unit.kg')}` : ''}`}
          {isSale(p) ? <s>{money(p.oldPrice!)}</s> : null}
        </span>
        <div className="bk-row">
          <span className="step">
            <button className="step-b" type="button" aria-label="−1" onClick={() => store.remove(p.id)}>
              <Icon name="minus" />
            </button>
            <span className="step-n">{`${q}${kg ? ` ${t('unit.kg')}` : ''}`}</span>
            <button
              className="step-b"
              type="button"
              aria-label="+1"
              disabled={q >= p.stock || q >= 100}
              onClick={() => {
                const err = store.add(p.id);
                if (err) toast(t(err, { what: p.name, n: p.stock }));
              }}
            >
              <Icon name="plus" />
            </button>
          </span>
          <b className="bk-line-sum num">{money(p.price * q)}</b>
        </div>
        <button className="link link-s" type="button" onClick={() => store.remove(p.id, q)}>
          {t('basket.back')}
        </button>
      </div>
    </li>
  );
}

// ------------------------------------------------------------------ search
export function SearchPanel() {
  return (
    <Sheet name="search" cls="wide search" label="search.title-h">
      <SearchBody />
    </Sheet>
  );
}

let lastQuery = ''; // kept between openings, like the old panel
let lastCat: number | null = null;

function SearchBody() {
  const e = useEngine();
  const store = useStore();
  const t = store.t;
  const [query, setQuery] = useState(lastQuery);
  const [cat, setCat] = useState<number | null>(lastCat);
  lastQuery = query;
  lastCat = cat;
  // search in the name, brand, size and every language's category name
  const index = useMemo(
    () =>
      store.products.map((p) => {
        const c = store.catById.get(p.categoryId);
        return { p, key: fold(`${p.name} ${p.brand} ${p.size} ${c?.nameUz} ${c?.nameRu} ${c?.nameEn}`) };
      }),
    [store.products, store.catById],
  );
  const words = fold(query).split(' ').filter(Boolean);
  let found = index.filter(({ p, key }) => (cat === null || p.categoryId === cat) && words.every((w) => key.includes(w)));
  if (words.length) found = found.sort((a, b) => Number(!fold(a.p.name).startsWith(words[0])) - Number(!fold(b.p.name).startsWith(words[0])));

  const chip = (id: number | null, label: string, color?: string) => (
    <button
      key={id ?? 'all'}
      className="chip"
      type="button"
      aria-pressed={cat === id}
      style={color ? cssVar({ '--c': color }) : undefined}
      onClick={() => setCat(cat === id ? null : id)}
    >
      {color ? <i /> : null}
      {label}
    </button>
  );
  return (
    <>
      <Head
        titleKey="search.title"
        extra={
          <label className="sr-field">
            <Icon name="search" />
            <input
              className="field"
              type="search"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              placeholder={t('search.ph')}
              aria-label={t('search.ph')}
              value={query}
              data-focus
              onChange={(ev) => setQuery(ev.target.value)}
            />
          </label>
        }
      />
      <div className="sr-body">
        <div className="chips" role="group">
          {chip(null, t('search.all'))}
          {store.categories.map((c) => chip(c.id, catName(c, store.lang), store.colorOf.get(c.id)))}
        </div>
        <p className="sr-count" aria-live="polite">
          {found.length ? t('search.found', { n: found.length }) : t('search.none')}
        </p>
        <div className="scroll sr-scroll">
          <ul className="sr-list">
            {found.slice(0, 120).map(({ p }, i) => {
              const sale = isSale(p);
              const q = store.qty(p.id);
              return (
                <li key={p.id} className={`sr-item tk rise${sale ? ' is-yellow' : ''}`} style={cssVar({ '--c': store.colorOf.get(p.categoryId) ?? '#888', '--i': String(Math.min(i, 16)) })}>
                  <div className="tk-top">{catName(store.catById.get(p.categoryId), store.lang)}</div>
                  <div className="sr-main">
                    <Thumb p={p} />
                    <div className="sr-what">
                      {p.brand ? <span className="card-brand">{p.brand}</span> : null}
                      <b>{p.name}</b>
                      <span className="card-size">{p.size}</span>
                    </div>
                  </div>
                  <div className="sr-cost">
                    <Price n={p.price} cls="is-small" unit={p.unit} />
                    {sale ? <s className="num">{money(p.oldPrice!)}</s> : null}
                  </div>
                  <div className="sr-acts">
                    <button className="btn btn-s" type="button" disabled={p.stock <= 0} onClick={() => e.take(p.id)}>
                      <Icon name={p.stock > 0 ? 'plus' : 'x'} />
                      {p.stock > 0 ? t('card.add') : t('card.out')}
                      {q ? <span className="sr-q">{q}</span> : null}
                    </button>
                    <button className="link" type="button" onClick={() => e.routeTo({ kind: 'product', id: p.id })}>
                      <Icon name="way" />
                      {t('search.route')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ map
export function MapPanel() {
  return (
    <Sheet name="map" cls="wide map" label="map.title-h">
      <MapBody />
    </Sheet>
  );
}

const MAP_S = 40; // px per metre on the canvas

function MapBody() {
  const e = useEngine();
  const l = useSnap().layout!;
  const store = useStore(['lang']);
  const t = store.t;
  const plan = useMemo(() => renderPlan(l, store, MAP_S), [l, store, store.lang]);
  const cv = useRef<HTMLCanvasElement>(null);
  const you = useRef<HTMLDivElement>(null);
  const pct = (x: number, z: number) => {
    const m = toMap(l, MAP_S, x, z);
    return { left: `${(m.x / plan.width) * 100}%`, top: `${(m.y / plan.height) * 100}%` };
  };
  // draw the plan, the route and "you" every frame while the map is open
  useEffect(() => {
    const ctx = cv.current!.getContext('2d')!;
    let raf = 0;
    const draw = () => {
      const w = e.where();
      ctx.drawImage(plan, 0, 0);
      drawRoute(ctx, l, MAP_S, w.route, 6);
      const m = toMap(l, MAP_S, w.x, w.z);
      drawYou(ctx, m.x, m.y, w.yaw, 16);
      if (you.current) Object.assign(you.current.style, pct(w.x, w.z));
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e, l, plan]);

  const pins: ReactNode[] = [];
  const items: ReactNode[] = [];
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
    const go = () => e.routeTo({ kind: 'dept', catId: d.cat.id });
    const name = catName(d.cat, store.lang);
    pins.push(
      <button key={d.cat.id} className="mp-pin" type="button" style={{ ...pct(x, z), ...cssVar({ '--c': d.color }) }} title={name} onClick={go}>
        {d.num}
      </button>,
    );
    items.push(
      <li key={d.cat.id} className="rise" style={cssVar({ '--i': String(items.length) })}>
        <button className="mp-item" type="button" style={cssVar({ '--c': d.color })} onClick={go} data-focus={items.length === 0 ? true : undefined}>
          <i>{d.num}</i>
          <span>{name}</span>
          <Icon name="way" />
        </button>
      </li>,
    );
  }
  const tx = (l.tills[0].x + l.tills[l.tills.length - 1].x) / 2;
  const toTills = () => e.routeTo({ kind: 'tills' });
  return (
    <>
      <Head titleKey="map.title" sub={t('map.hint')} />
      <div className="mp-body">
        <div className="mp-room">
          <div className="mp-box" style={{ aspectRatio: `${l.W} / ${l.D}` }}>
            <canvas ref={cv} width={plan.width} height={plan.height} />
            <div className="mp-names">
              {pins}
              <button className="mp-name" type="button" style={pct(tx, -3.2)} onClick={toTills}>
                <Icon name="till" />
                {t('map.tills')}
              </button>
              <span className="mp-name is-plain" style={pct((l.door.x0 + l.door.x1) / 2, -0.6)}>
                {t('map.entrance')}
              </span>
            </div>
            <div className="mp-you" ref={you}>
              <Icon name="arrow" />
              {t('map.you')}
            </div>
          </div>
        </div>
        <div className="mp-side scroll">
          <ul className="mp-list">
            {items}
            <li>
              <button className="mp-item" type="button" style={cssVar({ '--c': '#3b3b42' })} onClick={toTills}>
                <i>
                  <Icon name="till" />
                </i>
                <span>{t('map.tills')}</span>
                <Icon name="way" />
              </button>
            </li>
          </ul>
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ menu
export function MenuPanel() {
  return (
    <Sheet name="menu" cls="wide menu" label="menu.title-h">
      <MenuBody />
    </Sheet>
  );
}

function Slider({ k, min, max, step, fmt }: { k: 'sens' | 'fov'; min: number; max: number; step: number; fmt: (v: number) => string }) {
  const store = useStore(['settings', 'lang']);
  const v = store.settings[k];
  return (
    <label className="mn-row mn-slide">
      <span>{store.t(k === 'sens' ? 'menu.sens' : 'menu.fov')}</span>
      <output>{fmt(v)}</output>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={v}
        style={cssVar({ '--v': `${((v - min) / (max - min)) * 100}%` })}
        onChange={(ev) => store.set(k, Number(ev.target.value))}
      />
    </label>
  );
}

function MenuBody() {
  const e = useEngine();
  const store = useStore();
  const t = store.t;
  const s = store.settings;
  const keys: [ReactNode, string][] = [
    [<Kbd k={['W', 'A', 'S', 'D']} />, 'ctl.walk'],
    [<Kbd k="Shift" />, 'ctl.run'],
    [<Icon name="mouse" />, 'ctl.look'],
    [<><Icon name="hand" /><span className="or">{t('or')}</span><Kbd k="E" /></>, 'ctl.take'],
    [<Kbd k="Q" />, 'ctl.put'],
    [<Kbd k="B" />, 'ctl.basket'],
    [<Kbd k="F" />, 'ctl.search'],
    [<Kbd k="M" />, 'ctl.map'],
    [<Kbd k="T" />, 'ctl.cart'],
    [<Kbd k="Enter" />, 'ctl.till'],
    [<Kbd k="Esc" />, 'ctl.menu'],
  ];
  const c = store.customer;
  const orders = store.orders.slice(0, 5);
  const locale = store.lang === 'en' ? 'en-GB' : store.lang;
  return (
    <>
      <Head titleKey="menu.title" />
      <div className="mn-body">
        <div className="mn-a">
          <h3>{t('menu.lang')}</h3>
          <LangSwitch light />
          <h3>{t('menu.settings')}</h3>
          <button className="mn-row mn-switch" type="button" role="switch" aria-checked={s.sound} onClick={() => store.set('sound', !s.sound)}>
            <span>{t('menu.sound')}</span>
            <i />
          </button>
          <button className="mn-row mn-switch" type="button" role="switch" aria-checked={s.hq} onClick={() => store.set('hq', !s.hq)}>
            <span>{t('menu.hq')}</span>
            <i />
          </button>
          <Slider k="sens" min={0.3} max={2} step={0.1} fmt={(v) => `${v.toFixed(1)}×`} />
          <Slider k="fov" min={55} max={90} step={1} fmt={(v) => `${v}°`} />
          {c ? <h3>{t('menu.customer')}</h3> : null}
          {c ? (
            <div className="mn-who">
              <span>
                <b>{c.fullName}</b>
                <span>{c.phone}</span>
              </span>
              <button className="link" type="button" onClick={() => store.setCustomer(null)}>
                {t('menu.forget')}
              </button>
            </div>
          ) : null}
          <h3>{t('menu.orders')}</h3>
          {orders.length ? (
            <ul className="mn-orders">
              {orders.map((o) => (
                <li key={o.id}>
                  <b>{`№ ${o.id}`}</b>
                  <span>{new Date(o.savedAt).toLocaleDateString(locale)}</span>
                  <span className="num">{`${money(o.total)} ${t('cur')}`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mn-note">{t('menu.noOrders')}</p>
          )}
        </div>
        <div className="mn-b">
          <h3>{t('menu.keys')}</h3>
          <dl className="mn-keys">
            {keys.map(([k, label]) => (
              <div key={label}>
                <dt>{k}</dt>
                <dd>{t(label)}</dd>
              </div>
            ))}
          </dl>
          <button className="link" type="button" onClick={() => void e.reload()}>
            <Icon name="reload" />
            {t('menu.reload')}
          </button>
        </div>
      </div>
      <footer className="mn-foot">
        <p>{t('menu.note')}</p>
        <button className="btn btn-l" type="button" data-focus onClick={e.close}>
          {t('menu.continue')}
        </button>
      </footer>
    </>
  );
}
