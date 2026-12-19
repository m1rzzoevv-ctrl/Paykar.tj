import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '../api';
import { catName, money } from '../i18n';
import { drawRoute, drawYou, renderPlan, toMap } from '../world/map2d';
import { Icon, isSale, Kbd, Price, Sr, Thumb, useEngine, useSnap, useStore } from './common';

const MINI_SCALE = 12; // px per metre

export function Hud() {
  const e = useEngine();
  const snap = useSnap();
  const store = useStore();
  const t = store.t;
  const p = snap.hover;
  const free = snap.free;
  return (
    <div className={`hud${p ? ' has-card' : ''}${free ? ' is-free' : ''}`}>
      <div className={`cross${snap.aim ? ' is-on' : ''}`} />
      <div className="hud-l">
        <Mini />
        <Blade dept={snap.dept} />
      </div>
      <div className="hud-m">
        <Guide />
      </div>
      <div className="hud-r">
        <div className="hud-btns">
          <button className="rnd" type="button" onClick={() => e.open('search')}>
            <Icon name="search" />
            <Sr>{t('ctl.search')}</Sr>
            <Kbd k="F" />
          </button>
          <button className="rnd" type="button" onClick={() => e.open('menu')}>
            <Icon name="menu" />
            <Sr>{t('ctl.menu')}</Sr>
            <Kbd k="Esc" />
          </button>
        </div>
        <Bag />
      </div>
      <div className="hud-b">
        <Card p={p} />
        {snap.near ? (
          <button className={`near${store.count ? '' : ' is-off'}`} type="button" onClick={() => e.open('till')}>
            <span className="near-i">
              <Icon name="till" />
            </span>
            <b>{t(store.count ? 'hud.till' : 'hud.tillEmpty')}</b>
            {store.count ? <Kbd k="Enter" /> : null}
          </button>
        ) : null}
        <div className="free" hidden={!free}>
          <span>{t('hud.free')}</span>
        </div>
      </div>
      {e.touch ? <TouchControls p={p} /> : null}
    </div>
  );
}

// The round minimap: the engine calls the draw function every frame.
function Mini() {
  const e = useEngine();
  const snap = useSnap();
  const store = useStore(['lang']);
  const cv = useRef<HTMLCanvasElement>(null);
  const l = snap.layout;
  const plan = useMemo(() => (l ? renderPlan(l, store, MINI_SCALE) : null), [l, store, store.lang]);
  useEffect(() => {
    if (!l || !plan) return;
    e.miniDraw = (x, z, yaw, route) => {
      const c = cv.current;
      if (!c) return;
      const ctx = c.getContext('2d')!;
      const S = c.width;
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
      ctx.drawImage(plan, 0, 0);
      drawRoute(ctx, l, MINI_SCALE, route, 4);
      ctx.restore();
      drawYou(ctx, S / 2, S / 2, 0, 11);
    };
    return () => {
      e.miniDraw = null;
    };
  }, [e, l, plan]);
  return (
    <button className="mini" type="button" onClick={() => e.open('map')}>
      <canvas className="mini-c" ref={cv} width={304} height={304} />
      <Kbd k="M" />
      <Sr>{store.t('ctl.map')}</Sr>
    </button>
  );
}

// The department you are standing in; the key replays the slide-in on each new name.
function Blade({ dept }: { dept: { name: string; color: string } | null }) {
  const last = useRef(dept);
  if (dept) last.current = dept;
  const show = last.current;
  return (
    <div className={`blade${dept ? ' is-on is-new' : ''}`} key={dept?.name ?? 'off'} aria-live="polite" style={show ? { background: show.color } : undefined}>
      {show ? <b>{show.name}</b> : null}
    </div>
  );
}

function Guide() {
  const e = useEngine();
  const snap = useSnap();
  const t = useStore(['lang']).t;
  const g = snap.guide;
  if (!g) return null;
  return (
    <div className={`guide${g.here ? ' is-here' : ''}`}>
      <span className="guide-a">
        <Icon name="arrow" cls="ico guide-way" />
        <Icon name="check" cls="ico guide-ok" />
      </span>
      <span className="guide-t">
        <b>{g.title}</b>
        <span>{g.here ? t('guide.here') : t('guide.m', { m: g.m })}</span>
      </span>
      <button className="guide-x" type="button" onClick={() => e.clearRoute(true)}>
        <Icon name="x" />
        <Sr>{t('close')}</Sr>
      </button>
    </div>
  );
}

interface Strip {
  id: number;
  name: string;
  price: number;
  minus: boolean;
  out: boolean;
}

// The basket button, and a till tape that prints each item put in or taken out.
function Bag() {
  const e = useEngine();
  const store = useStore();
  const t = store.t;
  const n = store.count;
  const { total } = store.sums;
  const btn = useRef<HTMLButtonElement>(null);
  const [strips, setStrips] = useState<Strip[]>([]);
  useEffect(() => {
    let seq = 0;
    return store.on('cart', (d) => {
      const ev = d as { type: string; id?: number } | undefined;
      if (!ev || (ev.type !== 'add' && ev.type !== 'remove')) return;
      const b = btn.current;
      if (b) {
        b.classList.remove('is-hit');
        void b.offsetWidth;
        b.classList.add('is-hit');
      }
      const p = ev.id ? store.byId.get(ev.id) : null;
      if (!p) return;
      const id = ++seq;
      setStrips((s) => [{ id, name: p.name, price: p.price, minus: ev.type === 'remove', out: false }, ...s].slice(0, 3));
      requestAnimationFrame(() => setStrips((s) => s.map((x) => (x.id === id ? { ...x, out: true } : x))));
      setTimeout(() => {
        setStrips((s) => s.map((x) => (x.id === id ? { ...x, out: false } : x)));
        setTimeout(() => setStrips((s) => s.filter((x) => x.id !== id)), 300);
      }, 2400);
    });
  }, [store]);
  return (
    <div className="bagbox">
      <button ref={btn} className={`bag${n ? '' : ' is-empty'}`} type="button" aria-label={`${t('basket.title')}: ${n}`} onClick={() => e.open('basket')}>
        <span className="bag-i">
          <Icon name="basket" />
          <span className="bag-n num">{n ? String(n) : ''}</span>
        </span>
        <span className="bag-sum num">{n ? money(total) : t('hud.empty')}</span>
        <Kbd k="B" />
      </button>
      <div className="tape" aria-hidden="true">
        {strips.map((s) => (
          <div key={s.id} className={`strip${s.minus ? ' is-minus' : ''}${s.out ? ' is-out' : ''}`}>
            <div>
              <span>{s.name}</span>
              <b className="num">{`${s.minus ? '−' : '+'}${money(s.price)}`}</b>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// The shelf tag of the product under the crosshair.
function Card({ p }: { p: Product | null }) {
  const store = useStore();
  const last = useRef(p);
  if (p) last.current = p;
  const q = last.current;
  if (!q) return <div className="card" aria-live="polite" />;
  const t = store.t;
  const sale = isSale(q);
  const inBag = store.qty(q.id);
  const pct = sale ? Math.round((1 - q.price / q.oldPrice!) * 100) : 0;
  const meta = [q.size, q.unit === 'kg' ? t('card.perKg') : '', catName(store.catById.get(q.categoryId), store.lang)].filter(Boolean).join(', ');
  const counts = [inBag ? t('card.in', { n: inBag }) : '', q.stock > 0 ? t('card.left', { n: Math.max(0, q.stock - inBag) }) : ''].filter(Boolean);
  return (
    <div className={`card${p ? ' is-on' : ''}${sale ? ' is-yellow is-sale' : ''}`} aria-live="polite">
      <div className="card-top">
        <b>{sale ? t('card.sale') : ''}</b>
        <i>{sale ? t('card.off', { p: pct }) : ''}</i>
      </div>
      <div className="card-t tk">
        <Thumb p={q} cls="thumb card-pic" />
        <span className="card-what">
          {q.brand ? <span className="card-brand">{q.brand}</span> : null}
          <span className="card-name">{q.name}</span>
          <span className="card-size">{meta}</span>
        </span>
        <span className="card-cost">
          <Price n={q.price} cls="card-price" unit={q.unit} />
          <s className="card-old num">{sale ? money(q.oldPrice!) : ''}</s>
        </span>
      </div>
      <div className="card-rail">
        {q.stock > 0 ? (
          <span className="card-key only-keys">
            <span className="mouse">
              <Icon name="mouse" />
            </span>
            {t('or')}
            <Kbd k="E" />
            {t('card.add')}
          </span>
        ) : (
          <span className="card-key">{t('card.out')}</span>
        )}
        {inBag ? (
          <span className="card-key only-keys">
            <Kbd k="Q" />
            {t('card.put')}
          </span>
        ) : null}
        <span className="card-in">{counts.map((c) => <span key={c}>{c}</span>)}</span>
      </div>
    </div>
  );
}

// Phone: the move stick, the round "take" button and "put back".
function TouchControls({ p }: { p: Product | null }) {
  const e = useEngine();
  const store = useStore();
  const box = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current && knob.current) e.stickEl = { box: box.current, knob: knob.current };
    return () => {
      e.stickEl = null;
    };
  }, [e]);
  const t = store.t;
  return (
    <>
      <div className="stick" ref={box}>
        <div className="stick-k" ref={knob} />
      </div>
      <button className={`use${p ? ' is-on' : ''}`} type="button" onClick={() => e.take()}>
        <span className="use-i">
          <Icon name="basket" />
        </span>
        <Sr>{t('ctl.take')}</Sr>
      </button>
      <button className="put" type="button" hidden={!p || !store.qty(p.id)} onClick={() => e.put()}>
        <Icon name="minus" />
        <span>{t('card.put')}</span>
      </button>
    </>
  );
}
