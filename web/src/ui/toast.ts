// Short messages at the top of the screen. Anything can call toast(); the
// <Toasts> component shows them.
export interface Toast {
  id: number;
  msg: string;
  off: boolean;
}

let list: Toast[] = [];
let seq = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function toast(msg: string, ms = 2600) {
  const id = ++seq;
  list = [...list, { id, msg, off: false }].slice(-3);
  emit();
  setTimeout(() => {
    list = list.map((t) => (t.id === id ? { ...t, off: true } : t));
    emit();
    setTimeout(() => {
      list = list.filter((t) => t.id !== id);
      emit();
    }, 260);
  }, ms);
}

export const toasts = {
  subscribe(fn: () => void) {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
  get: () => list,
};
