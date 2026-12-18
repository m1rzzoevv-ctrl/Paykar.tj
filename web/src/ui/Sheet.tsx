import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PanelName } from '../engine';
import { Icon, Kbd, Sr, useEngine, useSnap, useStore } from './common';

// A panel: mounted when opened, slides in (`is-open` 20 ms later), slides out
// for 240 ms when closed, then unmounts. On open, focus goes to the element marked
// data-focus inside it, or to the panel itself.
export function Sheet({ name, cls, label, children }: { name: PanelName; cls: string; label: string; children: ReactNode }) {
  const open = useSnap().view === name;
  const [mounted, setMounted] = useState(open);
  const [on, setOn] = useState(false);
  const el = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) {
      setMounted(true);
      // a moment after mounting, so the slide-in transition runs
      const id = setTimeout(() => setOn(true), 20);
      return () => clearTimeout(id);
    }
    setOn(false);
    const id = setTimeout(() => setMounted(false), 240);
    return () => clearTimeout(id);
  }, [open]);
  useEffect(() => {
    if (!on || !el.current) return;
    const f = el.current.querySelector<HTMLElement>('[data-focus]');
    (f ?? el.current).focus({ preventScroll: true });
  }, [on]);
  if (!mounted) return null;
  return (
    <section ref={el} className={`panel ${cls}${on ? ' is-open' : ''}`} role="dialog" aria-modal="true" aria-labelledby={label} tabIndex={-1}>
      {children}
    </section>
  );
}

export function Head({ titleKey, sub, extra }: { titleKey: string; sub?: ReactNode; extra?: ReactNode }) {
  const e = useEngine();
  const t = useStore(['lang']).t;
  return (
    <header className="head">
      <div className="head-t">
        <h2 id={`${titleKey}-h`}>{t(titleKey)}</h2>
        {sub ? <p className="head-s">{sub}</p> : null}
      </div>
      {extra}
      <button className="x" type="button" onClick={e.close}>
        <Kbd k="Esc" />
        <Icon name="x" />
        <Sr>{t('close')}</Sr>
      </button>
    </header>
  );
}
