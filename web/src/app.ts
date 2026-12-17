import * as THREE from 'three';
import { loadCatalog } from './api';
import { catName, money } from './i18n';
import { setSound, sfx } from './sound';
import { Store, type SavedOrder } from './store';
import { ReceiptPanel, TillPanel } from './ui/checkout';
import { h, mountToasts, toast } from './ui/dom';
import { Hud } from './ui/hud';
import { BasketPanel, MapPanel, MenuPanel, SearchPanel, type AppActions, type Panel, type PanelName, type RouteTarget } from './ui/panels';
import { errorScreen, TitleScreen } from './ui/title';
import { planStore, type Layout } from './world/layout';
import { PathGrid, pathLength } from './world/path';
import { Player } from './world/player';
import { World, type Pick } from './world/world';

type State = 'loading' | 'title' | 'walk' | 'error';

const CENTER = new THREE.Vector2(0, 0);
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

export class App implements AppActions {
  readonly store = new Store();
  readonly player = new Player();
  readonly touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  private canvas = document.getElementById('view') as HTMLCanvasElement;
  private ui: HTMLElement;
  private scrim: HTMLElement;
  private world!: World;
  private hud: Hud;
  private title: TitleScreen;
  private panels: Record<PanelName, Panel>;
  private till: TillPanel;
  private receipt: ReceiptPanel;
  private state: State = 'loading';
  private view: PanelName | null = null;
  private lay!: Layout;
  private grid!: PathGrid;
  private locked = false;
  private mouse = new THREE.Vector2();
  private mouseIn = false;
  private hover: Pick | null = null;
  private last = performance.now();
  private clock = 0;
  // route
  private goal: { x: number; z: number } | null = null;
  private goalTitle: () => string = () => '';
  private routePts: { x: number; z: number }[] = [];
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
    this.scrim = h('div', { class: 'scrim', onclick: () => this.close() });
    this.hud = new Hud(s, { open: (p) => this.open(p), take: () => this.take(), put: () => this.put(), clearRoute: () => this.clearRoute(true) }, this.touch);
    this.title = new TitleScreen(s, () => this.enter(), this.touch);
    this.till = new TillPanel(s, this, (o) => this.showReceipt(o));
    this.receipt = new ReceiptPanel(s, this);
    this.panels = {
      basket: new BasketPanel(s, this),
      search: new SearchPanel(s, this),
      map: new MapPanel(s, this),
      menu: new MenuPanel(s, this),
      till: this.till,
      receipt: this.receipt,
    };
    this.ui = h('div', { class: `ui${this.touch ? ' is-touch' : ''}` }, this.hud.el, this.scrim, this.title.el);
    for (const p of Object.values(this.panels)) {
      p.el.hidden = true;
      this.ui.appendChild(p.el);
    }
    mountToasts(this.ui);
    document.body.appendChild(this.ui);
    this.ui.dataset.state = 'loading';

    try {
      this.world = new World(this.canvas, s);
    } catch (e) {
      this.fail(s.t('err.webgl'), String(e), null);
      return;
    }
    this.resize();
    addEventListener('resize', () => this.resize());
    this.bindInput();

    s.on('cart', (d) => {
      this.hud.updateBag(d as { type: string; id?: number });
      this.world.setCart(s.lines);
      if (this.view) this.panels[this.view].onCart();
      if (this.nearTill) this.hud.setNear(true);
    });
    s.on('lang', () => this.relabel());
    s.on('settings', () => {
      setSound(s.settings.sound);
      this.world.setFov(s.settings.fov);
    });

    requestAnimationFrame((t) => this.frame(t));
    void this.boot();
  }

  // ---------------------------------------------------------------- start
  private async boot() {
    this.state = 'loading';
    this.title.setStep('title.catalog', 0.2);
    let cat;
    try {
      cat = await loadCatalog();
    } catch (e) {
      this.fail(this.store.t('err.why'), e instanceof Error ? e.message : String(e), () => location.reload());
      return;
    }
    if (!cat.products.length) {
      this.fail(this.store.t('err.empty'), 'GET /products → 0', () => location.reload());
      return;
    }
    this.store.setCatalog(cat.categories, cat.products);
    this.title.setStep('title.build', 0.6);
    await new Promise((r) => setTimeout(r, 30));
    this.build();
    this.title.setStep('title.build', 1);
    this.title.setReady();
    this.state = 'title';
    this.ui.dataset.state = 'title';
  }

  private build() {
    const s = this.store;
    this.lay = planStore(s.categories, s.products, s.colorOf);
    this.world.build(this.lay);
    this.player.setSolids(this.lay.solids);
    this.grid = new PathGrid(this.lay.W, this.lay.D, this.lay.solids);
    this.hud.setLayout(this.lay);
    this.world.setCart(s.lines);
  }

  private fail(why: string, detail: string, retry: (() => void) | null) {
    this.state = 'error';
    this.ui.dataset.state = 'error';
    this.title.el.hidden = true;
    this.ui.appendChild(errorScreen(this.store, why, detail, retry));
  }

  private enter() {
    if (this.state !== 'title') return;
    sfx.wake();
    const st = this.lay.start;
    this.player.place(st.x, st.z, st.yaw);
    this.state = 'walk';
    this.ui.dataset.state = 'walk';
    this.title.leave();
    if (!this.touch) this.lock();
    this.hud.setFree(!this.touch && !this.locked);
    this.canvas.focus();
  }

  async reload() {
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
    this.hud.updateBag();
    if (this.view) this.panels[this.view].render();
    toast(`${s.t('menu.reload')}: ✓`);
  }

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
      if (!this.view) p.update(dt);
      this.interact();
      this.followRoute(now);
      this.where2(now);
      this.hud.drawMini(p.x, p.z, p.yaw, this.routePts);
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
    this.hud.setCard(pick?.product ?? null);
    this.hud.setAim(!!pick);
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
    if (atTill !== this.nearTill || atTill) {
      this.nearTill = atTill;
      this.hud.setNear(atTill && !this.view);
    }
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
    if (best) this.hud.setDept(best.name, best.color);
    else if (atTill) this.hud.setDept(this.store.t('guide.tills'), '#3b3b42');
    else this.hud.setDept(null);
  }

  // ---------------------------------------------------------------- shopping
  take(id?: number): boolean {
    const s = this.store;
    const pid = id ?? this.hover?.product.id;
    if (pid === undefined) return false;
    const p = s.byId.get(pid);
    if (!p) return false;
    const err = s.add(pid);
    if (err) {
      sfx.deny();
      toast(s.t(err, { what: p.name, n: p.stock }));
      return false;
    }
    sfx.add();
    if (this.hover && this.hover.product.id === pid && !this.view) this.world.flyToBasket(this.hover);
    if (this.view) toast(s.t('toast.added', { what: p.name, sum: `${money(s.sums.total)} ${s.t('cur')}` }), 1800);
    return true;
  }

  put() {
    const p = this.hover?.product;
    if (!p || !this.store.qty(p.id)) return;
    this.store.remove(p.id);
    sfx.remove();
  }

  // ---------------------------------------------------------------- panels
  open(name: PanelName) {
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
    if (this.view) this.hide(this.panels[this.view]);
    this.view = name;
    const panel = this.panels[name];
    panel.el.hidden = false;
    panel.render();
    requestAnimationFrame(() => panel.el.classList.add('is-open'));
    this.scrim.classList.add('is-on');
    this.scrim.classList.toggle('is-dark', name === 'receipt');
    this.ui.classList.add('has-panel');
    this.player.keys.clear();
    this.player.stick.x = this.player.stick.y = 0;
    this.hud.setCard(null);
    this.hud.setNear(false);
    this.world.showHighlight(null);
    if (this.locked) document.exitPointerLock();
    this.hud.setFree(false);
    (panel.focusEl ?? panel.el).focus({ preventScroll: true });
  }

  close() {
    if (!this.view) return;
    if (this.view === 'till' && this.till.busyNow) return;
    this.hide(this.panels[this.view]);
    this.view = null;
    this.scrim.classList.remove('is-on', 'is-dark');
    this.ui.classList.remove('has-panel');
    if (!this.touch) this.lock();
    this.hud.setFree(!this.touch && !this.locked);
    this.canvas.focus({ preventScroll: true });
  }

  private hide(p: Panel) {
    p.el.classList.remove('is-open');
    const el = p.el;
    setTimeout(() => {
      if (!el.classList.contains('is-open')) el.hidden = true;
    }, 240);
  }

  private showReceipt(o: SavedOrder) {
    this.receipt.order = o;
    this.clearRoute();
    this.open('receipt');
  }

  where() {
    return { x: this.player.x, z: this.player.z, yaw: this.player.yaw, route: this.routePts };
  }

  layout() {
    return this.lay;
  }

  private relabel() {
    const s = this.store;
    document.documentElement.lang = s.lang;
    this.world?.relabel();
    this.hud.relabel();
    if (this.state !== 'walk') this.title.render();
    if (this.view && this.view !== 'till') this.panels[this.view].render();
    this.deptAt = 0;
    this.hud.setDept(null);
    if (this.goal) this.hud.setGuide({ title: this.goalTitle(), dist: pathLength(this.routePts), here: !!this.hereSince });
  }

  // ---------------------------------------------------------------- routes
  routeTo(t: RouteTarget) {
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
    this.hud.setGuide({ title: this.goalTitle(), dist, here });
    if (here) {
      this.world.setRoute([]);
      this.routePts = [];
      if (now - this.hereSince > 3500) this.clearRoute();
    }
  }

  private clearRoute(said = false) {
    if (!this.goal) return;
    this.goal = null;
    this.routePts = [];
    this.world.setRoute(null);
    this.hud.setGuide(null);
    if (said) toast(this.store.t('toast.routeOff'), 1500);
  }

  // ---------------------------------------------------------------- input
  private resize() {
    this.world.resize(innerWidth, innerHeight);
  }

  private lock() {
    if (this.touch || this.state !== 'walk') return;
    try {
      const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      r?.catch?.(() => this.hud.setFree(true));
    } catch {
      this.hud.setFree(true);
    }
  }

  private bindInput() {
    const c = this.canvas;
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === c;
      this.hud.setFree(this.state === 'walk' && !this.view && !this.locked && !this.touch);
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
            this.world.flyToBasket(pick);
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

  private placeStick(s: { x: number; y: number; dx: number; dy: number } | null) {
    const st = this.hud.stick;
    const k = this.hud.stickKnob;
    if (!st || !k) return;
    st.classList.toggle('is-on', !!s);
    if (s) {
      st.style.left = `${s.x}px`;
      st.style.top = `${s.y}px`;
      k.style.transform = `translate(${s.dx}px, ${s.dy}px)`;
    } else {
      st.style.left = st.style.top = '';
      k.style.transform = '';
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
