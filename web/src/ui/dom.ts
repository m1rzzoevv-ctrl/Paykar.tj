import type { Product } from '../api';
import { money } from '../i18n';
import type { Store } from '../store';
import { shapeOf, thumb } from '../world/textures';

type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown> | null;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
      else if (k === 'class') el.className = String(v);
      else if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v as Record<string, string>)) {
          if (sk.startsWith('--')) el.style.setProperty(sk, sv);
          else (el.style as unknown as Record<string, string>)[sk] = sv;
        }
      }
      else if (k in el && k !== 'list' && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  add(el, kids);
  return el;
}

function add(el: Node, kids: Child[]) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else el.appendChild(typeof k === 'object' ? k : document.createTextNode(String(k)));
  }
}

export function text(el: Element, s: string) {
  if (el.textContent !== s) el.textContent = s;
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

export function icon(name: string, cls = 'ico') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', PATHS[name] ?? '');
  svg.appendChild(p);
  return svg;
}

export function kbd(...keys: string[]) {
  return keys.map((k) => h('kbd', null, k));
}

// "14 990 so'm" with the big figure and the small currency, like a shelf tag.
export function price(store: Store, n: number, cls = '', unit?: 'pc' | 'kg') {
  return h(
    'span',
    { class: `price ${cls}` },
    h('span', { class: 'price-a num' }, money(n)),
    h('span', { class: 'price-u' }, unit === 'kg' ? `${store.t('cur')}/${store.t('unit.kg')}` : store.t('cur')),
  );
}

export function thumbImg(store: Store, p: Product, cls = 'thumb') {
  return h('img', { class: cls, src: thumb(p, shapeOf(p, store.catById.get(p.categoryId))), alt: '', draggable: 'false' });
}

// One shared toast list.
let toastBox: HTMLElement | null = null;
export function toast(msg: string, ms = 2600) {
  if (!toastBox) return;
  const el = h('div', { class: 'toast', role: 'status' }, msg);
  toastBox.appendChild(el);
  while (toastBox.children.length > 3) toastBox.firstElementChild!.remove();
  setTimeout(() => {
    el.classList.add('is-off');
    setTimeout(() => el.remove(), 260);
  }, ms);
}
export function mountToasts(parent: HTMLElement) {
  toastBox = h('div', { class: 'toasts', 'aria-live': 'polite' });
  parent.appendChild(toastBox);
}
