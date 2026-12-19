import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { API_URL } from '../api';
import { LANGS } from '../i18n';
import { Icon, Kbd, Thumb, useEngine, useSnap, useStore } from './common';

export function LangSwitch({ light = false }: { light?: boolean }) {
  const store = useStore(['lang']);
  return (
    <div className={`lang${light ? ' lang-light' : ''}`} role="group" aria-label="Language">
      {LANGS.map((l) => (
        <button key={l.id} type="button" aria-pressed={store.lang === l.id} onClick={() => store.set('lang', l.id)}>
          {l.label}
        </button>
      ))}
    </div>
  );
}

export function TitleScreen() {
  const e = useEngine();
  const snap = useSnap();
  const store = useStore(['lang', 'cart']);
  const t = store.t;
  const ready = snap.phase === 'title';
  // stays on screen for 300 ms after entering, to slide away
  const [gone, setGone] = useState(false);
  const leaving = snap.phase === 'walk';
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => setGone(true), 300);
    return () => clearTimeout(id);
  }, [leaving]);
  const enterBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ready) enterBtn.current?.focus();
  }, [ready]);
  if (gone || snap.phase === 'error') return null;

  const ctl = (keys: ReactNode, label: string) => (
    <div className="ctl tk" key={label}>
      {keys}
      <span>{t(label)}</span>
    </div>
  );
  const rail = e.touch
    ? [ctl(<Icon name="hand" />, 'ctl.stick'), ctl(<Icon name="hand" />, 'ctl.drag'), ctl(<Icon name="basket" />, 'ctl.tap')]
    : [
        ctl(<Kbd k={['W', 'A', 'S', 'D']} />, 'ctl.walk'),
        ctl(<Icon name="mouse" />, 'ctl.look'),
        ctl(<Icon name="hand" />, 'ctl.take'),
        ctl(<Kbd k="B" />, 'ctl.basket'),
        ctl(<Kbd k="F" />, 'ctl.search'),
        ctl(<Kbd k="M" />, 'ctl.map'),
      ];
  // a few real products in the poster picture, offers first
  const pics = [...store.products].sort((a, b) => Number(!!b.oldPrice) - Number(!!a.oldPrice)).slice(0, 5);
  const n = store.count;

  return (
    <div className={`title${leaving ? ' is-leaving' : ''}`}>
      <div className="title-lang">
        <LangSwitch />
      </div>
      <div className="hang">
        <div className="poster">
          <h1>
            Paykar<small>.tj</small>
          </h1>
          <span className="poster-3d">3D</span>
          <div className="poster-pic">
            <div className="pp">
              {!pics.length ? [0, 1, 2, 3, 4].map((i) => <i key={i} className="pp-skel" style={{ '--drop': `${[6, -4, 0, -6, 4][i]}%`, '--i': i } as CSSProperties} />) : null}
              {pics.map((p, i) => (
                <Thumb key={p.id} p={p} style={{ '--drop': `${[6, -4, 0, -6, 4][i]}%` } as CSSProperties} />
              ))}
            </div>
          </div>
          <p className="poster-band">{t('title.band')}</p>
        </div>
        <div className="sheet">
          <p className="sheet-what">{t('title.what')}</p>
          <div className="sheet-load" hidden={ready || leaving}>
            <div className="sheet-bar">
              <i style={{ transform: `scaleX(${snap.step.progress})` }} />
            </div>
            <p className="sheet-step">{t(snap.step.key)}</p>
          </div>
          <div className="sheet-ready" hidden={!ready && !leaving}>
            <button ref={enterBtn} className="btn" type="button" onClick={e.enter}>
              {t('title.enter')}
              {e.touch ? null : <Kbd k="Enter" />}
            </button>
            {n ? <p className="sheet-kept">{t('title.kept', { n })}</p> : null}
            <p className="sheet-kept">{t('title.demo')}</p>
          </div>
        </div>
      </div>
      <div className="title-rail">
        <div className="rail">{rail}</div>
      </div>
    </div>
  );
}

export function ErrorScreen() {
  const snap = useSnap();
  const store = useStore(['lang']);
  const err = snap.error;
  if (snap.phase !== 'error' || !err) return null;
  const t = store.t;
  return (
    <div className="err" role="alert">
      <div className="hang">
        <div className="sheet">
          <p className="err-h">{t('err.title')}</p>
          <p className="err-why">{err.why}</p>
          {err.retry ? (
            <button className="btn" type="button" onClick={err.retry}>
              <Icon name="reload" />
              {t('err.retry')}
            </button>
          ) : null}
          <p className="err-detail">{`${API_URL} · ${err.detail}`}</p>
        </div>
      </div>
    </div>
  );
}
