import * as THREE from 'three';
import { loadCatalog, type Product } from './api';
import { catName, money } from './i18n';
import { musicOn, startMusic, stopMusic } from './music';
import { setSound, sfx } from './sound';
import { Store, type SavedOrder } from './store';
import { toast } from './ui/toast';
import { planStore, type Layout } from './world/layout';
import { PathGrid, pathLength } from './world/path';
import { Player } from './world/player';
import { World, type Pick } from './world/world';

export type Phase = 'loading' | 'title' | 'walk' | 'error';
export type PanelName = 'basket' | 'search' | 'map' | 'menu' | 'till' | 'receipt';
export type RouteTarget = { kind: 'product'; id: number } | { kind: 'dept'; catId: number } | { kind: 'tills' };
type Pt = { x: number; z: number };

// Everything the React screens show. A new object each time something changes.
export interface Snap {
  phase: Phase;
  step: { key: string; progress: number };
  error: { why: string; detail: string; retry: (() => void) | null } | null;
  view: PanelName | null;
  hover: Product | null;
  aim: boolean;
  near: boolean;
  free: boolean;
  dept: { name: string; color: string } | null;
  guide: { title: string; m: number; here: boolean } | null;
  receipt: SavedOrder | null;
  layout: Layout | null;
}

const CENTER = new THREE.Vector2(0, 0);
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

// The 3D store, the walking and the shopping rules. It owns no DOM except the canvas;
// the React components read `snap` and call the methods below.
export class Engine {
  readonly store = new Store();
  readonly player = new Player();
  readonly touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  readonly canvas = document.getElementById('view') as HTMLCanvasElement;
  snap: Snap = {
    phase: 'loading', step: { key: 'title.catalog', progress: 0 }, error: null, view: null, hover: null,
    aim: false, near: false, free: false, dept: null, guide: null, receipt: null, layout: null,
  };
  // set by components
  tillBusy = false;
  miniDraw: ((x: number, z: number, yaw: number, route: Pt[]) => void) | null = null;
  stickEl: { box: HTMLElement; knob: HTMLElement } | null = null;

  private subs = new Set<() => void>();
  private world!: World;
  private lay!: Layout;
  private grid!: PathGrid;
  private locked = false;
  private wantMusic = true; // N turns the New Year song off and on
  private mouse = new THREE.Vector2();
  private mouseIn = false;
  private hover: Pick | null = null;
  private last = performance.now();
  private clock = 0;
  // route
  private goal: Pt | null = null;
  private goalTitle: () => string = () => '';
  private routePts: Pt[] = [];
  private routeAt = 0;
  private routeFrom = { x: 0, z: 0 };
  private hereSince = 0;
  private deptAt = 0;
  private nearTill = false;
  // touch
  private stickId = -1;
  private stickO = { x: 0, y: 0 };
  private lookId = -1;
  private lookP = { x: 0, y: 0, x0: 0, y0: 0, t: 0 };

  constructor() {
    const s = this.store;
    setSound(s.settings.sound);
    document.documentElement.lang = s.lang;
    try {
      this.world = new World(this.canvas, s);
    } catch (e) {
      this.fail(s.t('err.webgl'), String(e), null);
      return;
    }
    this.resize();
    addEventListener('resize', () => this.resize());
    this.bindInput();

    s.on('cart', () => this.world.setCart(s.lines));
    s.on('lang', () => this.relabel());
    s.on('settings', () => {
      setSound(s.settings.sound);
      if (!s.settings.sound) stopMusic();
      else if (this.wantMusic && this.snap.phase === 'walk') startMusic();
      this.world.setFov(s.settings.fov);
    });

    requestAnimationFrame((t) => this.frame(t));
    void this.boot();
  }

  // ---------------------------------------------------------------- state for React
  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => void this.subs.delete(fn);
  };
  getSnap = () => this.snap;

  private set(patch: Partial<Snap>) {
    let changed = false;
    for (const k of Object.keys(patch) as (keyof Snap)[]) {
      if (this.snap[k] !== patch[k]) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    this.snap = { ...this.snap, ...patch };
    this.subs.forEach((f) => f());
  }

  private get state() {
    return this.snap.phase;
  }
  private get view() {
    return this.snap.view;
  }

  // ---------------------------------------------------------------- start
  private async boot() {
    this.set({ phase: 'loading', step: { key: 'title.catalog', progress: 0.2 } });
    let cat;
    try {
      // labels and tags are drawn on canvases: wait for Rubik (at most 3 s, offline is fine)
      const fonts = Promise.all(['500 16px Rubik', 'italic 800 50px Rubik'].map((f) => document.fonts.load(f, 'Ўқ0'))).catch(() => null);
      [cat] = await Promise.all([loadCatalog(), Promise.race([fonts, new Promise((r) => setTimeout(r, 3000))])]);
    } catch (e) {
      this.fail(this.store.t('err.why'), e instanceof Error ? e.message : String(e), () => location.reload());
      return;
    }
    if (!cat.products.length) {
      this.fail(this.store.t('err.empty'), 'GET /products → 0', () => location.reload());
      return;
    }
    this.store.setCatalog(cat.categories, cat.products);
    this.set({ step: { key: 'title.build', progress: 0.6 } });
    await new Promise((r) => setTimeout(r, 30));
    this.build();
    this.set({ phase: 'title', step: { key: 'title.build', progress: 1 } });
  }

  private build() {
    const s = this.store;
    this.lay = planStore(s.categories, s.products, s.colorOf);
    this.world.build(this.lay);
    this.player.setSolids(this.lay.solids);
    this.grid = new PathGrid(this.lay.W, this.lay.D, this.lay.solids);
    this.world.setCart(s.lines);
    this.set({ layout: this.lay });
  }

  private fail(why: string, detail: string, retry: (() => void) | null) {
    this.set({ phase: 'error', error: { why, detail, retry } });
  }

  enter = () => {
    if (this.state !== 'title') return;
    sfx.wake();
    if (this.wantMusic && this.store.settings.sound) startMusic();
    const st = this.lay.start;
    this.player.place(st.x, st.z, st.yaw);
    this.set({ phase: 'walk' });
    if (!this.touch) this.lock();
    this.set({ free: !this.touch && !this.locked });
    this.canvas.focus();
  };

  reload = async () => {
    const s = this.store;
    try {
      const cat = await loadCatalog();
      s.setCatalog(cat.categories, cat.products);
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
      return;
    }
    const { x, z, yaw } = this.player;
    this.build();
    this.player.place(x, z, yaw);
    this.clearRoute();
    s.emit('cart', { type: 'reload' });
    toast(`${s.t('menu.reload')}: ✓`);
  };

  // ---------------------------------------------------------------- frame
  private frame(now: number) {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.clock += dt;
    if (!this.lay) {
      this.world?.update(dt, { x: 0, z: 0, yaw: 0, pitch: 0, bob: 0 });
      return;
    }
    const p = this.player;
    if (this.state === 'walk') {
      p.cart = this.world.carrying;
      // the parked trolley and the other shoppers are obstacles too
      const pr = this.world.parkedRect();
      p.extra = this.world.shopperBodies().map((b) => ({ x0: b.x - 0.22, z0: b.z - 0.22, x1: b.x + 0.22, z1: b.z + 0.22 }));
      if (pr) p.extra.push(pr);
      if (!this.view) p.update(dt);
      this.interact();
      this.followRoute(now);
      this.where2(now);
      this.miniDraw?.(p.x, p.z, p.yaw, this.routePts);
    } else {
      // the store behind the title screen: look around slowly from the door
      const st = this.lay.start;
      p.place(st.x - 1.5, st.z - 1, st.yaw + 0.35 + Math.sin(this.clock * 0.25) * 0.45);
    }
    this.world.update(dt, p);
  }

  private interact() {
    let pick: Pick | null = null;
    if (!this.view) {
      const ndc = this.locked || this.touch ? CENTER : this.mouseIn ? this.mouse : null;
      if (ndc) pick = this.world.pick(ndc);
    }
    this.hover = pick;
    this.set({ hover: pick?.product ?? null, aim: !!pick });
    this.world.showHighlight(pick?.slot ?? null);
    this.canvas.style.cursor = !this.locked && pick ? 'pointer' : '';
  }

  // Department under the minimap, and the "pay here" prompt at the tills.
  private where2(now: number) {
    if (now - this.deptAt < 250) return;
    this.deptAt = now;
    const p = this.player;
    const l = this.lay;
    const tz = l.tillZone;
    const atTill = p.x > tz.x0 && p.x < tz.x1 && p.z > tz.z0 && p.z < tz.z1;
    this.nearTill = atTill;
    this.set({ near: atTill && !this.view });
    let best: { name: string; color: string; d: number } | null = null;
    for (const f of l.faces) {
      const dx = p.x - f.x;
      const dz = p.z - f.z;
      const along = dx * Math.cos(f.rot) - dz * Math.sin(f.rot);
      const out = dx * Math.sin(f.rot) + dz * Math.cos(f.rot);
      if (Math.abs(along) < f.length / 2 + 0.3 && out > 0 && out < 2.4 && (!best || out < best.d)) {
        best = { name: catName(f.cat, this.store.lang), color: this.store.colorOf.get(f.cat.id) ?? '#d8232a', d: out };
      }
    }
    const dept = best ?? (atTill ? { name: this.store.t('guide.tills'), color: '#3b3b42' } : null);
    const cur = this.snap.dept;
    if (dept?.name !== cur?.name || dept?.color !== cur?.color) this.set({ dept: dept ? { name: dept.name, color: dept.color } : null });
  }

  // ---------------------------------------------------------------- shopping
  take = (id?: number): boolean => {
    const s = this.store;
    const pid = id ?? this.hover?.product.id;
    if (pid === undefined) return false;
    const p = s.byId.get(pid);
    if (!p) return false;
    // the pack under the crosshair is the one that leaves the shelf
    const aimed = this.hover && this.hover.product.id === pid && !this.view ? this.hover : null;
    this.world.aimAt(aimed);
    const err = s.add(pid);
    this.world.aimAt(null);
    if (err) {
      sfx.deny();
      toast(s.t(err, { what: p.name, n: p.stock }));
      return false;
    }
    sfx.add();
    if (aimed) this.world.flyToBasket(aimed);
    if (this.view) toast(s.t('toast.added', { what: p.name, sum: `${money(s.sums.total)} ${s.t('cur')}` }), 1800);
    return true;
  };

  put = () => {
    const p = this.hover?.product;
    if (!p || !this.store.qty(p.id)) return;
    this.store.remove(p.id);
    sfx.remove();
  };

  // ---------------------------------------------------------------- panels
  open = (name: PanelName) => {
    if (this.state !== 'walk') return;
    if (name === 'till' && !this.store.count) {
      sfx.deny();
      toast(this.store.t('hud.tillEmpty'));
      return;
    }
    if (this.view === name && name !== 'receipt') {
      this.close();
      return;
    }
    if (this.view === 'till' && this.tillBusy) return;
    this.player.keys.clear();
    this.player.stick.x = this.player.stick.y = 0;
    this.hover = null;
    this.world.showHighlight(null);
    if (this.locked) document.exitPointerLock();
    this.set({ view: name, hover: null, aim: false, near: false, free: false });
    // the nearest cashier scans while the till is open
    this.world.setScanning(name === 'till' ? this.nearestTill() : null);
  };

  private nearestTill() {
    let best = 0;
    this.lay.tills.forEach((t, i) => {
      if (Math.abs(t.x + 1 - this.player.x) < Math.abs(this.lay.tills[best].x + 1 - this.player.x)) best = i;
    });
    return best;
  }

  close = () => {
    if (!this.view) return;
    if (this.view === 'till' && this.tillBusy) return;
    this.world.setScanning(null);
    this.set({ view: null });
    if (!this.touch) this.lock();
    this.set({ free: !this.touch && !this.locked });
    this.canvas.focus({ preventScroll: true });
  };

  showReceipt = (o: SavedOrder) => {
    this.tillBusy = false;
    this.set({ receipt: o });
    this.clearRoute();
    this.set({ view: null });
    this.open('receipt');
  };

  where = () => ({ x: this.player.x, z: this.player.z, yaw: this.player.yaw, route: this.routePts });

  private relabel() {
    const s = this.store;
    document.documentElement.lang = s.lang;
    this.world?.relabel();
    this.deptAt = 0;
    this.set({ dept: null });
    if (this.goal) this.setGuide(pathLength(this.routePts), !!this.hereSince);
  }

  // ---------------------------------------------------------------- routes
  routeTo = (t: RouteTarget) => {
    const s = this.store;
    const l = this.lay;
    if (t.kind === 'product') {
      const spot = l.spotOf.get(t.id);
      const p = s.byId.get(t.id);
      if (!spot || !p) return;
      this.goal = { x: spot.x, z: spot.z };
      this.goalTitle = () => p.name;
    } else if (t.kind === 'dept') {
      const d = l.depts.find((x) => x.cat.id === t.catId);
      if (!d) return;
      this.goal = d.spot;
      this.goalTitle = () => catName(d.cat, s.lang);
    } else {
      this.goal = l.tillSpot;
      this.goalTitle = () => s.t('guide.tills');
    }
    this.hereSince = 0;
    this.routeAt = 0;
    this.close();
    this.followRoute(performance.now());
  };

  private setGuide(dist: number, here: boolean) {
    const g = this.snap.guide;
    const title = this.goalTitle();
    const m = Math.max(1, Math.round(dist));
    if (g && g.title === title && g.m === m && g.here === here) return;
    this.set({ guide: { title, m, here } });
  }

  private followRoute(now: number) {
    if (!this.goal) return;
    const p = this.player;
    const moved = Math.hypot(p.x - this.routeFrom.x, p.z - this.routeFrom.z);
    if (now - this.routeAt > 450 || moved > 0.6 || !this.routePts.length) {
      this.routeAt = now;
      this.routeFrom = { x: p.x, z: p.z };
      this.routePts = this.grid.find({ x: p.x, z: p.z }, this.goal);
      this.world.setRoute(this.routePts);
    }
    const dist = pathLength(this.routePts);
    const here = Math.hypot(p.x - this.goal.x, p.z - this.goal.z) < 1.3;
    if (here && !this.hereSince) {
      this.hereSince = now;
      sfx.click();
    }
    if (!here) this.hereSince = 0;
    this.setGuide(dist, here);
    if (here) {
      this.world.setRoute([]);
      this.routePts = [];
      if (now - this.hereSince > 3500) this.clearRoute();
    }
  }

  clearRoute = (said = false) => {
    if (!this.goal) return;
    this.goal = null;
    this.routePts = [];
    this.world.setRoute(null);
    this.set({ guide: null });
    if (said) toast(this.store.t('toast.routeOff'), 1500);
  };

  // ---------------------------------------------------------------- input
  private resize() {
    this.world.resize(innerWidth, innerHeight);
  }

  private lock() {
    if (this.touch || this.state !== 'walk') return;
    try {
      const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      r?.catch?.(() => this.set({ free: true }));
    } catch {
      this.set({ free: true });
    }
  }

  private bindInput() {
    const c = this.canvas;
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === c;
      this.set({ free: this.state === 'walk' && !this.view && !this.locked && !this.touch });
    });
    c.addEventListener('mousemove', (e) => {
      if (this.locked) {
        const k = 0.0022 * this.store.settings.sens;
        this.player.look(e.movementX * k, e.movementY * k);
      } else {
        this.mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
        this.mouseIn = true;
      }
    });
    c.addEventListener('mouseleave', () => (this.mouseIn = false));
    c.addEventListener('click', (e) => {
      if (this.state !== 'walk' || this.view || this.touch || e.button !== 0) return;
      sfx.wake();
      if (this.hover) this.take();
      else if (!this.locked) this.lock();
    });
    c.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.state === 'walk' && !this.view) this.put();
    });

    // touch: stick in the bottom-left, drag elsewhere to look, tap a product to take it
    c.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || this.state !== 'walk' || this.view) return;
      sfx.wake();
      const inStick = e.clientX < innerWidth * 0.46 && e.clientY > innerHeight * 0.55;
      if (inStick && this.stickId < 0) {
        this.stickId = e.pointerId;
        this.stickO = { x: e.clientX, y: e.clientY };
        this.moveStick(e.clientX, e.clientY);
      } else if (this.lookId < 0) {
        this.lookId = e.pointerId;
        this.lookP = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() };
      }
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickId) this.moveStick(e.clientX, e.clientY);
      else if (e.pointerId === this.lookId) {
        const k = 0.0055 * this.store.settings.sens;
        this.player.look((e.clientX - this.lookP.x) * k, (e.clientY - this.lookP.y) * k);
        this.lookP.x = e.clientX;
        this.lookP.y = e.clientY;
      }
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId === this.stickId) {
        this.stickId = -1;
        this.player.stick.x = this.player.stick.y = 0;
        this.placeStick(null);
      } else if (e.pointerId === this.lookId) {
        this.lookId = -1;
        const tap = Math.hypot(e.clientX - this.lookP.x0, e.clientY - this.lookP.y0) < 12 && performance.now() - this.lookP.t < 350;
        if (tap && e.type === 'pointerup') {
          const pick = this.world.pick(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), 4);
          if (pick) {
            this.hover = pick;
            this.take(pick.product.id);
          }
        }
      }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);

    addEventListener('keydown', (e) => this.key(e));
    addEventListener('keyup', (e) => this.player.keys.delete(e.code));
    addEventListener('blur', () => this.player.keys.clear());
    document.addEventListener('visibilitychange', () => this.player.keys.clear());
  }

  private moveStick(x: number, y: number) {
    const R = 50;
    let dx = x - this.stickO.x;
    let dy = y - this.stickO.y;
    const d = Math.hypot(dx, dy);
    if (d > R) {
      dx = (dx / d) * R;
      dy = (dy / d) * R;
    }
    this.player.stick.x = dx / R;
    this.player.stick.y = dy / R;
    this.placeStick({ x: this.stickO.x, y: this.stickO.y, dx, dy });
  }

  // the stick follows the thumb every pointer move: set its style directly, not through React
  private placeStick(s: { x: number; y: number; dx: number; dy: number } | null) {
    const el = this.stickEl;
    if (!el) return;
    el.box.classList.toggle('is-on', !!s);
    if (s) {
      el.box.style.left = `${s.x}px`;
      el.box.style.top = `${s.y}px`;
      el.knob.style.transform = `translate(${s.dx}px, ${s.dy}px)`;
    } else {
      el.box.style.left = el.box.style.top = '';
      el.knob.style.transform = '';
    }
  }

  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.state === 'title') {
      if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) this.enter();
      return;
    }
    if (this.state !== 'walk') return;
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (this.view) {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.close();
      } else if (!typing && !e.repeat) {
        const toggle: Record<string, PanelName> = { KeyB: 'basket', KeyM: 'map', KeyF: 'search' };
        const p = toggle[e.code];
        if (p && this.view !== 'till' && this.view !== 'receipt') {
          e.preventDefault();
          this.open(p);
        }
      }
      return;
    }
    if (MOVE_KEYS.has(e.code)) {
      this.player.keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
      return;
    }
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyE':
        this.take();
        break;
      case 'KeyQ':
        this.put();
        break;
      case 'KeyN': {
        this.wantMusic = !musicOn();
        if (this.wantMusic && this.store.settings.sound) startMusic();
        else stopMusic();
        toast(this.store.t(musicOn() ? 'music.on' : 'music.off'), 1600);
        break;
      }
      case 'KeyT': {
        const r = this.world.toggleCart(this.player);
        toast(this.store.t(`cart.${r}`), 2600);
        if (r !== 'far') sfx.click();
        else sfx.deny();
        break;
      }
      case 'KeyB':
        this.open('basket');
        break;
      case 'KeyF':
      case 'Slash':
        e.preventDefault();
        this.open('search');
        break;
      case 'KeyM':
        this.open('map');
        break;
      case 'Escape':
        this.open('menu');
        break;
      case 'Enter':
        if (this.nearTill) this.open('till');
        break;
    }
  }
}
