import { createContext, useContext, useEffect, useReducer, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import type { Product } from '../api';
import type { Engine, Snap } from '../engine';
import { money } from '../i18n';
import type { Store } from '../store';
import { shapeOf, thumb } from '../world/textures';

export const EngineCtx = createContext<Engine>(null!);

export function useEngine(): Engine {
  return useContext(EngineCtx);
}

export function useSnap(): Snap {
  const e = useEngine();
  return useSyncExternalStore(e.subscribe, e.getSnap);
}

// Re-renders when the basket, the language, the settings or the customer change.
export function useStore(events = ['cart', 'lang', 'settings', 'customer']): Store {
  const store = useEngine().store;
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const offs = events.map((ev) => store.on(ev, bump));
    return () => offs.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, events.join()]);
  return store;
}

const PATHS: Record<string, string> = {
  basket: 'M3 9h18l-2 11H5L3 9zM8 9l4-6M16 9l-4-6M9 13v4M15 13v4',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5',
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  x: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  way: 'M5 19 19 5M9 5h10v10',
  check: 'M5 12l5 5 9-10',
  cash: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 10v4M18 10v4',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2',
  print: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z',
  sound: 'M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11',
  mouse: 'M12 3a6 6 0 0 0-6 6v6a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6zM12 3v6',
  hand: 'M8 13V5a2 2 0 0 1 4 0v6M12 11V4a2 2 0 0 1 4 0v8M16 11a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.5L4 14a2 2 0 0 1 3.4-2L8 13',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  till: 'M4 20h16M6 20V10h12v10M8 10V6h8v4M9 14h2M13 14h2',
  reload: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  back: 'M10 6 4 12l6 6M4 12h16',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  arrow: 'M12 4l6 16-6-4-6 4z',
};

export function Icon({ name, cls = 'ico' }: { name: string; cls?: string }) {
  return (
    <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name] ?? ''} />
    </svg>
  );
}

export function Kbd({ k }: { k: string | string[] }) {
  return <>{(Array.isArray(k) ? k : [k]).map((x) => <kbd key={x}>{x}</kbd>)}</>;
}

// "14,03 somoni" with the big figure and the small currency, like a shelf tag.
export function Price({ n, cls = '', unit }: { n: number; cls?: string; unit?: 'pc' | 'kg' }) {
  const store = useEngine().store;
  return (
    <span className={`price ${cls}`}>
      <span className="price-a num">{money(n)}</span>
      <span className="price-u">{unit === 'kg' ? `${store.t('cur')}/${store.t('unit.kg')}` : store.t('cur')}</span>
    </span>
  );
}

// a small drawn picture of the pack (cached by textures.ts)
export function Thumb({ p, cls = 'thumb', style }: { p: Product; cls?: string; style?: CSSProperties }) {
  const store = useEngine().store;
  return <img className={cls} src={thumb(p, shapeOf(p, store.catById.get(p.categoryId)))} alt="" draggable={false} style={style} />;
}

export function Sr({ children }: { children: ReactNode }) {
  return <span className="sr">{children}</span>;
}

export const isSale = (p: Product) => !!p.oldPrice && p.oldPrice > p.price;
