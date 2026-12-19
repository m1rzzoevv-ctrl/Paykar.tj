import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Product } from '../api';
import type { Store } from '../store';
import { catName } from '../i18n';
import { frontPoint, type Face, type Layout, type Slot } from './layout';
import { at, Batch, faceMatrix, lambert, tmpM, tmpP, tmpQ, tmpS, UP } from './util';
import { buildDecor, type Decor } from './decor';
import { buildShoppers, type Shoppers } from './shoppers';
import { buildOutside, type Outside } from './outside';
import {
  brandPlate, canvas, dimsOf, pegboardCanvas, drawBoard, drawPoster, drawSign, drawTag, floorCanvas, fruitLook, fruitSkinCanvas, cakeCanvas, isWater, crustCanvas, nonTopCanvas, hash, labelCanvas, productColor,
  shadowCanvas, shapeOf, type Shape, type TagText,
} from './textures';

const EYE = 1.62;

export const BRAND = 'Paykar.tj';

export interface Pick {
  product: Product;
  slot: Slot;
  mesh: THREE.InstancedMesh;
  instance: number;
  dist: number;
}

interface ProductVisual {
  shape: Shape;
  geo: THREE.BufferGeometry;
  mat: THREE.Material | THREE.Material[];
  mesh: THREE.InstancedMesh;
  slots: Slot[]; // slot of each instance
  base: THREE.Matrix4[]; // where each pack stands when the shelf is full
  order: number[]; // which pack goes first when one is taken
  hidden: number[]; // packs taken off the shelf, in the order they were taken
  tagCanvas: HTMLCanvasElement;
  tagTex: THREE.CanvasTexture;
  tagMesh: THREE.InstancedMesh;
  tagSlots: Slot[];
}

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  layout!: Layout;
  private root = new THREE.Group();
  private visuals = new Map<number, ProductVisual>();
  private pickables: THREE.InstancedMesh[] = [];
  private raycaster = new THREE.Raycaster();
  private highlight: THREE.LineSegments;
  private route: THREE.InstancedMesh;
  private routeEnd: THREE.Group;
  private routePts: { x: number; z: number }[] = [];
  private routePhase = 0;
  private signs: (() => void)[] = [];
  private anims: { obj: THREE.Object3D; t: number; dur: number; from: THREE.Matrix4; step: (k: number) => void }[] = [];
  private maxAniso = 4;
  private trolley: THREE.Group;
  private cartLoad = new THREE.Group();
  private cartYaw = 0;
  carrying = true;
  private parked = { x: 0, z: 0, yaw: 0 };
  private decor: Decor | null = null;
  private shoppers: Shoppers | null = null;
  private outside: Outside | null = null;
  private doorLeaves: { mesh: THREE.Mesh; shut: number; open: number }[] = [];
  private doorOpen = 0;
  private time = 0;
  private hands: THREE.Group | null = null;

  constructor(
    canvasEl: HTMLCanvasElement,
    private store: Store,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.camera = new THREE.PerspectiveCamera(store.settings.fov, 1, 0.05, 90);
    this.camera.rotation.order = 'YXZ';
    this.scene.background = new THREE.Color('#9db2c8');
    // a faint haze gives the long aisles depth
    this.scene.fog = new THREE.Fog('#cfc6bc', 22, 70);
    this.scene.add(this.root);

    const hl = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    this.highlight = new THREE.LineSegments(hl, new THREE.LineBasicMaterial({ color: '#ffdf3a', linewidth: 2 }));
    this.highlight.visible = false;
    this.scene.add(this.highlight);

    // route chevrons on the floor
    const ch = new THREE.Shape();
    ch.moveTo(-0.16, -0.2);
    ch.lineTo(0, 0.06);
    ch.lineTo(0.16, -0.2);
    ch.lineTo(0.16, -0.04);
    ch.lineTo(0, 0.24);
    ch.lineTo(-0.16, -0.04);
    ch.closePath();
    const chGeo = new THREE.ShapeGeometry(ch);
    chGeo.rotateX(-Math.PI / 2);
    this.route = new THREE.InstancedMesh(
      chGeo,
      new THREE.MeshBasicMaterial({ color: '#d8232a', transparent: true, opacity: 0.92, depthWrite: false }),
      400,
    );
    this.route.count = 0;
    this.route.frustumCulled = false;
    this.route.renderOrder = 2;
    this.scene.add(this.route);
    this.routeEnd = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.42, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d8232a', transparent: true, opacity: 0.9, depthWrite: false }),
    );
    ring.position.y = 0.012;
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 16).rotateX(Math.PI), lambert('#d8232a', { emissive: '#5a0a0a' }));
    pin.position.y = 2.25;
    pin.name = 'pin';
    this.routeEnd.add(ring, pin);
    this.routeEnd.visible = false;
    this.scene.add(this.routeEnd);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    this.scene.add(new THREE.HemisphereLight('#fffaf2', '#5e5650', 0.85));
    const sun = new THREE.DirectionalLight('#fff6ea', 1.25);
    sun.position.set(0.4, 1, 0.65);
    this.scene.add(sun);
    this.sun = sun;
    this.hq = store.settings.hq;
    this.trolley = this.buildTrolley();
    this.scene.add(this.trolley);
  }

  // ---- high quality: soft contact shadows (GTAO), bloom on lights, SMAA, real shadows ----
  private sun!: THREE.DirectionalLight;
  private hq = true;
  setQuality(hq: boolean) {
    if (hq === this.hq) return;
    this.hq = hq;
    this.setupShadows();
  }
  // The key light casts soft shadows over the part of the shop around the camera.
  private setupShadows() {
    const r = this.renderer;
    r.shadowMap.enabled = this.hq;
    r.shadowMap.type = THREE.PCFShadowMap;
    const s = this.sun;
    s.castShadow = this.hq;
    s.shadow.mapSize.set(1024, 1024);
    const cam = s.shadow.camera;
    cam.left = cam.bottom = -14;
    cam.right = cam.top = 14;
    cam.near = 0.5;
    cam.far = 40;
    cam.updateProjectionMatrix();
    s.shadow.bias = -0.0005;
    s.shadow.normalBias = 0.03;
    s.shadow.radius = 3;
    this.scene.add(s.target);
    // materials must recompile when shadows switch on or off
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
    });
  }
  private castShadows() {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.Material;
      const see = Array.isArray(mat) ? true : !mat.transparent && !(mat as THREE.MeshBasicMaterial).isMeshBasicMaterial;
      m.receiveShadow = see;
      // the floor and walls only receive; people, shelves, goods and the tree cast
      // goods (instanced) only receive: thousands of packs casting would slow every frame
      m.castShadow = see && !(m.geometry instanceof THREE.PlaneGeometry) && !(m as THREE.InstancedMesh).isInstancedMesh;
    });
  }

  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setFov(fov: number) {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  private tex(c: HTMLCanvasElement) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.maxAniso;
    return t;
  }

  tagText(): TagText {
    const t = this.store.t;
    return { cur: t('cur'), unitKg: t('unit.kg'), sale: t('card.sale'), out: t('card.out') };
  }

  // ---------------------------------------------------------------- build
  build(layout: Layout) {
    this.layout = layout;
    this.root.clear();
    this.doorLeaves = [];
    this.visuals.clear();
    this.pickables = [];
    this.signs = [];
    const b = new Batch();
    this.buildRoom(b);
    for (const f of layout.faces) this.buildFixture(b, f);
    this.buildTills(b);
    this.buildProducts();
    this.buildSigns();
    b.build(this.root);
    this.decor = buildDecor(layout, (c) => this.tex(c));
    this.root.add(this.decor.group);
    this.shoppers = buildShoppers(layout, 6);
    this.root.add(this.shoppers.group);
    this.outside = buildOutside(layout, (c) => this.tex(c));
    this.root.add(this.outside.group);
    this.castShadows();
    this.setupShadows();
  }

  private buildRoom(b: Batch) {
    const { W, D, H, door } = this.layout;
    // floor
    const ft = this.tex(floorCanvas());
    ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
    ft.repeat.set(W / 2.4, D / 2.4); // tiles of 60 cm
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lambert('#ffffff', { map: ft, roughness: 0.68 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(W / 2, 0, -D / 2);
    this.root.add(floor);

    const box = new THREE.BoxGeometry(1, 1, 1);
    const wall = lambert('#ead3bb', { roughness: 0.85 });
    const lowWall = lambert('#3c3d43', { roughness: 0.7 });
    const red = lambert('#d8232a');
    const skirting = lambert('#3b3b42');
    // north, west, east walls
    b.add(box, wall, at(W / 2, H / 2, -D - 0.1, W + 0.4, H, 0.2));
    b.add(box, wall, at(-0.1, H / 2, -D / 2, 0.2, H, D));
    b.add(box, wall, at(W + 0.1, H / 2, -D / 2, 0.2, H, D));
    // south wall with the door gap
    // a long shop window between the tills and the door looks out on the street
    const wx0 = this.layout.tills[this.layout.tills.length - 1].x + 2.2;
    const wx1 = door.x0 - 0.8;
    const wy0 = 1.35;
    const wy1 = 3.4;
    b.add(box, wall, at(wx0 / 2, H / 2, 0.1, wx0, H, 0.2));
    b.add(box, wall, at((wx0 + wx1) / 2, wy0 / 2, 0.1, wx1 - wx0, wy0, 0.2));
    b.add(box, wall, at((wx0 + wx1) / 2, (H + wy1) / 2, 0.1, wx1 - wx0, H - wy1, 0.2));
    b.add(box, wall, at((wx1 + door.x0) / 2, H / 2, 0.1, door.x0 - wx1, H, 0.2));
    {
      const glassW = new THREE.MeshStandardMaterial({ color: '#dceef6', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, depthWrite: false });
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(wx1 - wx0, wy1 - wy0), glassW);
      pane.position.set((wx0 + wx1) / 2, (wy0 + wy1) / 2, 0.02);
      pane.rotation.y = Math.PI;
      this.root.add(pane);
      const mull = lambert('#2c2e33', { roughness: 0.4, metalness: 0.4 });
      const n = Math.max(2, Math.round((wx1 - wx0) / 2.2));
      for (let i = 0; i <= n; i++) b.add(box, mull, at(wx0 + ((wx1 - wx0) / n) * i, (wy0 + wy1) / 2, 0.03, 0.07, wy1 - wy0, 0.1));
      b.add(box, mull, at((wx0 + wx1) / 2, wy0, 0.03, wx1 - wx0, 0.08, 0.14));
      b.add(box, mull, at((wx0 + wx1) / 2, wy1, 0.03, wx1 - wx0, 0.08, 0.14));
      // a garland of snow-white frost painted along the bottom of the glass
      b.add(box, lambert('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.2 }), at((wx0 + wx1) / 2, wy0 + 0.08, 0.005, wx1 - wx0, 0.06, 0.01));
    }
    // ---- the street front of the building ----
    {
      const clad = lambert('#2e3136', { roughness: 0.55, metalness: 0.3 });
      const plinth = lambert('#55585e', { roughness: 0.8 });
      const zO = 0.225;
      const seg = (x0: number, x1: number, y0: number, y1: number, m = clad) =>
        x1 > x0 && b.add(box, m, at((x0 + x1) / 2, (y0 + y1) / 2, zO, x1 - x0, y1 - y0, 0.05));
      seg(-0.3, wx0, 0, H + 0.6);
      seg(wx1, door.x0, 0, H + 0.6);
      seg(door.x1, W + 0.3, 0, H + 0.6);
      seg(wx0, wx1, 0, wy0);
      seg(wx0, wx1, wy1, H + 0.6);
      seg(door.x0, door.x1, 2.4, H + 0.6);
      seg(-0.3, door.x0, 0, 0.35, plinth);
      seg(door.x1, W + 0.3, 0, 0.35, plinth);
      // a red band and snow along the parapet
      b.add(box, lambert('#c41f28', { roughness: 0.45 }), at(W / 2, H + 0.45, zO + 0.03, W + 0.6, 0.18, 0.06));
      b.add(box, lambert('#f3f6fa', { roughness: 0.9 }), at(W / 2, H + 0.62, 0.12, W + 0.6, 0.06, 0.32));
      // canopy over the door with snow on it and two warm down-lights
      const dc = (door.x0 + door.x1) / 2;
      const dw2 = door.x1 - door.x0 + 1.6;
      b.add(box, lambert('#c41f28', { roughness: 0.4 }), at(dc, 2.72, 0.95, dw2, 0.14, 1.5));
      b.add(box, lambert('#f3f6fa', { roughness: 0.9 }), at(dc, 2.82, 0.95, dw2 - 0.1, 0.06, 1.45));
      const warm = new THREE.MeshBasicMaterial({ color: '#ffe7b8' });
      for (const k of [-0.25, 0.25]) b.add(box, warm, at(dc + k * dw2, 2.64, 1.2, 0.3, 0.02, 0.3));
      // the name over the door, lit, facing the street
      this.board(BRAND, 6.5, 1.25, dc - 4, H - 0.4, zO + 0.04, 0, 'Супермаркет · 24/7', '#c41f28');
      // opening hours plate by the door
      this.board('08:00 – 23:00', 0.9, 0.35, door.x1 + 0.7, 1.6, zO + 0.04, 0, undefined, '#ffffff', '#2e3136');
    }
    b.add(box, wall, at((door.x1 + W) / 2, H / 2, 0.1, W - door.x1, H, 0.2));
    b.add(box, wall, at((door.x0 + door.x1) / 2, (H + 2.4) / 2, 0.1, door.x1 - door.x0, H - 2.4, 0.2));
    // red band and dark skirting all round
    for (const [x, z, sx, sz] of [
      [W / 2, -D + 0.01, W, 0.02], [0.01, -D / 2, 0.02, D], [W - 0.01, -D / 2, 0.02, D], [W / 2, -0.01, W, 0.02],
    ]) {
      b.add(box, red, at(x, H - 0.14, z, sx, 0.22, sz));
      b.add(box, skirting, at(x, 0.06, z, sx, 0.12, sz));
      // the dark lower part of the walls
      if (z === -0.01) {
        // south wall: leave the doorway open
        b.add(box, lowWall, at(door.x0 / 2, 0.65, z, door.x0, 1.3, sz));
        b.add(box, lowWall, at((door.x1 + W) / 2, 0.65, z, W - door.x1, 1.3, sz));
      } else b.add(box, lowWall, at(x, 0.65, z, sx, 1.3, sz));
    }
    // glass doors and the bright street behind them
    const glass = new THREE.MeshStandardMaterial({ color: '#cfe8f2', transparent: true, opacity: 0.28, depthWrite: false });
    const frame = lambert('#56565f');
    const dw = door.x1 - door.x0;
    for (const k of [0.25, 0.75]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(dw / 2 - 0.08, 2.3), glass);
      pane.position.set(door.x0 + dw * k, 1.17, -0.06);
      pane.rotation.y = Math.PI;
      this.root.add(pane);
      // sliding doors: each leaf slides sideways into the wall
      this.doorLeaves.push({ mesh: pane, shut: door.x0 + dw * k, open: door.x0 + dw * k + (k < 0.5 ? -1 : 1) * (dw / 2 - 0.05) });
    }
    b.add(box, frame, at(door.x0, 1.2, 0.03, 0.08, 2.4, 0.1));
    b.add(box, frame, at(door.x1, 1.2, 0.03, 0.08, 2.4, 0.1));
    b.add(box, frame, at(door.x0 + dw / 2, 2.36, 0.03, dw, 0.08, 0.1));
    // doormat
    b.add(box, lambert('#4a4a52'), at(door.x0 + dw / 2, 0.005, -1.1, dw, 0.01, 1.8));


    // fake soft shadows under fixtures
    const sh = new THREE.MeshBasicMaterial({ map: this.tex(shadowCanvas()), transparent: true, depthWrite: false });
    const shGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (const f of this.layout.faces) {
      // dark at the fixture's front edge, clear half a metre out
      b.add(shGeo, sh, faceMatrix(f).multiply(at(0, 0.004, 0.25, f.length, 1, 0.5)));
    }

    // store name board above the tills and a sale poster wall
    this.board(BRAND.toUpperCase(), 6, 1.1, (this.layout.tills[0].x + this.layout.tills[this.layout.tills.length - 1].x) / 2, H - 1.0, -0.05, Math.PI, '3D', '#d8232a');
    this.posters();
    // the New Year banner over the main walkway, facing the entrance
    this.board('Соли нав муборак!', 6.4, 1.15, W / 2 + 2, H - 1.05, -7.6, 0, 'Yangi yilingiz bilan! · С Новым годом! · Happy New Year!', '#9e1520', '#ffe27a');
  }

  // A flat board with text on it, facing direction rot.
  private board(text: string | (() => string), w: number, h: number, x: number, y: number, z: number, rot: number, band?: string | (() => string), bg = '#d8232a', fg = '#fff') {
    const [c] = canvas(1024, Math.round((1024 * h) / w / 64) * 64 || 128);
    const t = this.tex(c);
    const draw = () => {
      drawBoard(c, typeof text === 'function' ? text() : text, bg, fg, typeof band === 'function' ? band() : band);
      t.needsUpdate = true;
    };
    draw();
    if (typeof text === 'function' || typeof band === 'function') this.signs.push(draw);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
    m.position.set(x, y, z);
    m.rotation.y = rot;
    this.root.add(m);
    return m;
  }

  private posters() {
    const { W, H, D } = this.layout;
    const sale = this.store.products.filter((p) => p.oldPrice && p.oldPrice > p.price && p.stock > 0).slice(0, 4);
    const spots = [
      { x: 0.02, z: -D * 0.32, rot: Math.PI / 2 },
      { x: 0.02, z: -D * 0.62, rot: Math.PI / 2 },
      { x: W - 0.02, z: -D * 0.38, rot: -Math.PI / 2 },
      { x: W - 0.02, z: -D * 0.68, rot: -Math.PI / 2 },
    ];
    sale.forEach((p, i) => {
      const s = spots[i];
      const [c] = canvas(512, 768);
      const t = this.tex(c);
      const draw = () =>
        drawPoster(c, p, shapeOf(p, this.store.catById.get(p.categoryId)), this.store.t('card.sale').toUpperCase(), this.store.t('cur'), () => (t.needsUpdate = true));
      draw();
      this.signs.push(draw);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.05), new THREE.MeshBasicMaterial({ map: t }));
      m.position.set(s.x, H - 0.8, s.z);
      m.rotation.y = s.rot;
      this.root.add(m);
    });
  }

  private buildFixture(b: Batch, f: Face) {
    const M = faceMatrix(f);
    const box = new THREE.BoxGeometry(1, 1, 1);
    const color = this.store.colorOf.get(f.cat.id) ?? '#888';
    const L = f.length;
    const d = f.depth;
    const add = (mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
      b.add(box, mat, M.clone().multiply(at(x, y, z, sx, sy, sz)));
    const mats = this.mats();
    const dept = this.deptMat(color);
    if (f.kind === 'shelf') {
      // graphite gondola: kick plate, perforated back, solid end panels
      add(mats.rail, 0, 0.07, -d / 2 + 0.02, L, 0.14, d - 0.04);
      add(mats.back, 0, f.height / 2, -d + 0.015, L, f.height, 0.03);
      if (f.outer) add(mats.frame, 0, f.height / 2, -d - 0.012, L, f.height, 0.02);
      for (const e of [-1, 1]) {
        add(mats.frame, e * (L / 2 + 0.02), f.height / 2 + 0.01, -d / 2, 0.04, f.height + 0.02, d);
        // white end-cap trim
        add(mats.white, e * (L / 2 + 0.042), f.height / 2, 0.002, 0.006, f.height, 0.02);
      }
      for (const y of f.levels) {
        add(mats.metal, 0, y - 0.0125, -(d - 0.04) / 2, L, 0.025, d - 0.04);
        // white price rail with a thin department accent line
        add(mats.white, 0, y - 0.04, 0.006, L, 0.06, 0.014);
        add(dept, 0, y - 0.072, 0.012, L, 0.006, 0.004);
      }
      add(mats.metal, 0, f.height - 0.01, -(d - 0.04) / 2, L, 0.02, d - 0.04);
      const bays = Math.round(L / f.bay);
      for (let k = 0; k <= bays; k++) add(mats.frame, -L / 2 + (L / bays) * k, f.height / 2, -d + 0.05, 0.04, f.height, 0.06);
      // graphite header with a department line
      add(mats.frame, 0, f.height + 0.02, -d / 2, L + 0.08, 0.04, d);
      add(mats.frame, 0, f.height + 0.14, -0.05, L + 0.08, 0.2, 0.05);
      add(dept, 0, f.height + 0.05, -0.022, L + 0.08, 0.025, 0.006);
    } else if (f.kind === 'counter') {
      // a patisserie case: walnut base, white top, lit glass case with two glass shelves
      const walnut = this.mats().walnut;
      add(walnut, 0, 0.15, -d / 2, L, 0.3, d);
      add(mats.white, 0, 0.31, -d / 2, L + 0.02, 0.025, d + 0.02);
      add(mats.frame, 0, 0.02, -d / 2 + 0.02, L, 0.04, d - 0.04);
      for (const y of f.levels.slice(1)) add(this.mats().glassShelf, 0, y - 0.01, -d / 2, L - 0.04, 0.012, d - 0.1);
      add(mats.coldLight, 0, f.height - 0.02, -d / 2, L - 0.1, 0.015, 0.06);
      for (const e of [-1, 1]) add(mats.frame, e * (L / 2 - 0.01), (f.height + 0.3) / 2, -d / 2, 0.02, f.height - 0.3, d);
      add(mats.frame, 0, f.height, -d / 2, L, 0.03, d);
      // the glass: a sloping front pane and the top
      const g = this.mats().glass;
      const front = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.04, Math.hypot(f.height - 0.32, 0.25)), g);
      front.applyMatrix4(faceMatrix(f).multiply(at(0, (f.height + 0.32) / 2, 0.01 - 0.125)).multiply(new THREE.Matrix4().makeRotationX(-Math.atan2(0.25, f.height - 0.32))));
      this.root.add(front);
      // back counter for the seller, with a till
      add(walnut, 0, 0.45, -d - 0.95, L, 0.9, 0.5);
      add(mats.white, 0, 0.91, -d - 0.95, L + 0.02, 0.025, 0.52);
      add(mats.screen, L / 2 - 0.5, 1.05, -d - 0.85, 0.3, 0.2, 0.02);
    } else if (f.kind === 'chiller') {
      add(mats.white, 0, 0.12, -d / 2, L, 0.24, d);
      add(mats.coldBack, 0, f.height / 2, -d + 0.02, L, f.height, 0.04);
      add(mats.white, -L / 2 + 0.03, f.height / 2, -d / 2, 0.06, f.height, d);
      add(mats.white, L / 2 - 0.03, f.height / 2, -d / 2, 0.06, f.height, d);
      for (const y of f.levels) {
        add(mats.metal, 0, y - 0.0125, -(d - 0.1) / 2, L - 0.12, 0.025, d - 0.1);
        add(dept, 0, y - 0.035, 0.004, L - 0.12, 0.05, 0.01);
      }
      add(mats.white, 0, f.height + 0.2, -d / 2 - 0.1, L, 0.4, d + 0.2);
      add(mats.coldLight, 0, f.height - 0.015, -d / 2, L - 0.2, 0.02, d * 0.6);
      // a lip at the bottom front (open chiller)
      add(mats.white, 0, 0.3, 0.02, L - 0.12, 0.12, 0.04);
    } else {
      // produce: a wooden half-table with crates
      add(mats.wood, 0, 0.33, -d / 2, L, 0.66, d);
      for (let k = 0; k < Math.round(L / f.bay); k++) {
        const u = -L / 2 + f.bay * (k + 0.5);
        add(mats.crate, u, 0.7, -d / 2, f.bay - 0.06, 0.08, d - 0.06);
        add(mats.crateEdge, u, 0.78, -0.03, f.bay - 0.06, 0.08, 0.04);
        add(mats.crateEdge, u - f.bay / 2 + 0.05, 0.78, -d / 2, 0.04, 0.08, d - 0.06);
      }
    }
  }

  private _mats?: Record<string, THREE.Material>;
  private mats() {
    if (!this._mats) {
      this._mats = {
        rail: lambert('#26282d', { roughness: 0.5, metalness: 0.3 }),
        back: (() => {
          const t = this.tex(pegboardCanvas());
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(12, 2);
          return lambert('#ffffff', { map: t, roughness: 0.55, metalness: 0.25 });
        })(),
        metal: lambert('#d6d8dc', { roughness: 0.38, metalness: 0.45 }),
        frame: lambert('#2c2e33', { roughness: 0.45, metalness: 0.35 }),
        white: lambert('#f7f6f2'),
        walnut: lambert('#5a3b26', { roughness: 0.45 }),
        glassShelf: lambert('#dff1f6', { roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35 }),
        glass: new THREE.MeshStandardMaterial({ color: '#e6f4f8', roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),
        coldBack: lambert('#dfeef5', { emissive: '#4a6a78', emissiveIntensity: 0.35 }),
        coldLight: new THREE.MeshBasicMaterial({ color: '#f4fbff' }),
        wood: lambert('#8b5e36'),
        crate: lambert('#a8773f'),
        crateEdge: lambert('#c99a5a'),
        till: lambert('#3b3b42'),
        belt: lambert('#1e1e22'),
        steel: lambert('#b9bcc2', { metalness: 0.6, roughness: 0.35 }),
        screen: new THREE.MeshBasicMaterial({ color: '#1b3a5a' }),
        basket: lambert('#d8232a'),
      };
    }
    return this._mats;
  }
  private deptCache = new Map<string, THREE.Material>();
  private deptMat(color: string) {
    if (!this.deptCache.has(color)) this.deptCache.set(color, lambert(color, { emissive: color, emissiveIntensity: 0.15 }));
    return this.deptCache.get(color)!;
  }

  private buildTills(b: Batch) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const m = this.mats();
    for (const t of this.layout.tills) {
      const len = t.z0 - t.z1;
      const cz = (t.z0 + t.z1) / 2;
      b.add(box, m.till, at(t.x, 0.42, cz, 0.7, 0.84, len));
      b.add(box, m.belt, at(t.x - 0.05, 0.85, cz - 0.25, 0.42, 0.02, len - 0.6));
      b.add(box, m.steel, at(t.x + 0.22, 0.86, t.z0 - 0.4, 0.2, 0.04, 0.5));
      // screen on a stand, facing the shopper's lane (east side)
      b.add(box, m.steel, at(t.x + 0.25, 1.05, t.z0 - 0.35, 0.04, 0.4, 0.04));
      b.add(box, m.screen, at(t.x + 0.25, 1.3, t.z0 - 0.35, 0.03, 0.22, 0.32));
      // lane pole and light
      b.add(box, m.steel, at(t.x - 0.3, 1.25, t.z1 + 0.15, 0.05, 2.5, 0.05));
    }
    // lane numbers
    for (const t of this.layout.tills) {
      const [c] = canvas(256, 256);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#d8232a';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#fff';
      ctx.font = 'italic 800 170px Rubik, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(t.num), 128, 140);
      const mat = new THREE.MeshBasicMaterial({ map: this.tex(c) });
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), mat);
      cube.position.set(t.x - 0.3, 2.6, t.z1 + 0.15);
      this.root.add(cube);
    }
    // "KASSA" board over the till line
    const tl = this.layout.tills;
    this.board(
      () => this.store.t('guide.tills').toUpperCase(), 4.2, 0.7,
      (tl[0].x + tl[tl.length - 1].x) / 2, 2.85, -5.2, 0, undefined, '#3b3b42',
    ).material.side = THREE.DoubleSide;
    // a stack of red baskets by the door
    const { door } = this.layout;
    for (let k = 0; k < 6; k++) b.add(box, m.basket, at(door.x0 - 0.6, 0.15 + k * 0.07, -0.7, 0.45, 0.06, 0.32));
    b.add(box, m.basket, at(door.x0 - 0.6, 0.06, -0.7, 0.45, 0.12, 0.32));
  }

  // ---------------------------------------------------------------- products
  private buildProducts() {
    const bySlot = new Map<number, Slot[]>();
    for (const s of this.layout.slots) {
      if (!bySlot.has(s.p.id)) bySlot.set(s.p.id, []);
      bySlot.get(s.p.id)!.push(s);
    }
    const geoCache = new Map<string, THREE.BufferGeometry>();
    const tagGeo = new THREE.PlaneGeometry(0.16, 0.08);
    const tt = this.tagText();
    for (const [pid, slots] of bySlot) {
      const p = slots[0].p;
      const cat = this.store.catById.get(p.categoryId);
      const shape = shapeOf(p, cat);
      const dims = dimsOf(shape, p);
      const key = `${shape}:${shape === 'fruit' ? skinOf(p) : ''}:${dims.map((v) => v.toFixed(3)).join(',')}`;
      if (!geoCache.has(key)) geoCache.set(key, this.geometry(shape, dims, p));
      const geo = geoCache.get(key)!;
      const mat = this.material(p, shape);
      const matrices: THREE.Matrix4[] = [];
      const colors: THREE.Color[] = [];
      const instSlots: Slot[] = [];
      const prio: number[] = [];
      for (const s of slots) this.fill(s, shape, dims, matrices, colors, instSlots, p, prio);
      const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      // Taking order: top and front packs first, one slot after another,
      // so every slot of the product thins out evenly.
      const perSlot = slots.map((s) => instSlots.map((x, i) => (x === s ? i : -1)).filter((i) => i >= 0).sort((a, b) => prio[a] - prio[b]));
      const order: number[] = [];
      for (let r = 0; order.length < matrices.length; r++) for (const list of perSlot) if (r < list.length) order.push(list[r]);
      if (shape === 'fruit') colors.forEach((c, i) => mesh.setColorAt(i, c));
      mesh.computeBoundingSphere();
      mesh.userData.pid = pid;
      this.root.add(mesh);
      this.pickables.push(mesh);

      // one tag per slot
      const [tc] = canvas(256, 128);
      drawTag(p, tt, tc);
      const tagTex = this.tex(tc);
      const tagMesh = new THREE.InstancedMesh(tagGeo, new THREE.MeshBasicMaterial({ map: tagTex }), slots.length);
      slots.forEach((s, i) => {
        const f = s.face;
        const y = f.kind === 'produce' ? 0.6 : f.levels[s.level] - 0.035;
        const z = f.kind === 'produce' ? 0.012 : 0.011;
        tagMesh.setMatrixAt(i, faceMatrix(f).multiply(at(s.u, y, z)));
      });
      tagMesh.computeBoundingSphere();
      tagMesh.userData.pid = pid;
      tagMesh.userData.tag = true;
      this.root.add(tagMesh);
      this.pickables.push(tagMesh);
      this.visuals.set(pid, { shape, geo, mat, mesh, slots: instSlots, base: matrices, order, hidden: [], tagCanvas: tc, tagTex, tagMesh, tagSlots: slots });
    }
  }

  private geometry(shape: Shape, [w, h, d]: [number, number, number], p?: Product): THREE.BufferGeometry {
    let g: THREE.BufferGeometry;
    switch (shape) {
      case 'bottle': {
        const r = w / 2;
        const prof = (t: number) =>
          t < 0.04 ? r * (0.85 + t * 3.7) : t < 0.62 ? r : t < 0.82 ? r * (1 - ((t - 0.62) / 0.2) * 0.62) : t < 0.92 ? r * 0.38 : r * 0.4;
        const pts: THREE.Vector2[] = [];
        for (let i = 0; i <= 18; i++) {
          const t = i / 18;
          pts.push(new THREE.Vector2(i === 0 || i === 18 ? 0.0001 : prof(t), t * h));
        }
        g = new THREE.LatheGeometry(pts, 16);
        break;
      }
      case 'fruit': {
        // a slightly lumpy, squashed sphere; apples and the like get dimples at both poles
        const kind = p ? skinOf(p) : 'smooth';
        if (kind === 'banana') return bananaBunch(w);
        g = new THREE.SphereGeometry(w / 2, 22, 16);
        const pos = g.attributes.position as THREE.BufferAttribute;
        const v = new THREE.Vector3();
        const r = w / 2;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i);
          const yy = v.y / r;
          let k = 1 + 0.025 * Math.sin(v.x * 90 + v.z * 70) * Math.cos(v.y * 80);
          if (kind === 'smooth') k *= 1 - 0.16 * Math.exp(-(((1 - Math.abs(yy)) / 0.12) ** 2));
          if (kind === 'pored') k *= 1 + 0.012 * Math.sin(v.x * 400) * Math.sin(v.z * 400);
          v.multiplyScalar(k);
          v.y *= kind === 'smooth' ? 0.9 : 0.95;
          pos.setXYZ(i, v.x, v.y, v.z);
        }
        g.computeVertexNormals();
        g.translate(0, w / 2, 0);
        return g;
      }
      case 'cake':
        return cakeGeometry(w, h);
      case 'loaf':
        g = new THREE.CapsuleGeometry(h / 2, w - h, 4, 10);
        g.rotateZ(Math.PI / 2);
        g.scale(1, 1, d / h);
        g.translate(0, h / 2, 0);
        return g;
      case 'flat':
        g = new THREE.CylinderGeometry(w / 2, w / 2 * 0.94, h, 20);
        g.translate(0, h / 2, 0);
        return g;
      default:
        g = new THREE.BoxGeometry(w, h, d);
        g.translate(0, h / 2, 0);
        return g;
    }
    return g;
  }

  private material(p: Product, shape: Shape): THREE.Material | THREE.Material[] {
    switch (shape) {
      case 'fruit': {
        const kind = skinOf(p);
        const t = this.tex(fruitSkinCanvas(kind === 'banana' ? 'smooth' : kind));
        return lambert('#ffffff', { map: t, roughness: kind === 'pored' ? 0.62 : kind === 'striped' ? 0.45 : kind === 'banana' ? 0.5 : 0.3, vertexColors: kind === 'banana' });
      }
      case 'cake': {
        const [side, top] = cakeCanvas(p);
        const sideT = this.tex(side);
        sideT.wrapS = THREE.RepeatWrapping;
        const n = p.name.toLowerCase();
        const choc = /шоколад|прага|сникерс|тирамису|choco/.test(n);
        const berry = /клубник|мева|бархат|berry/.test(n);
        // order matches cakeGeometry: side, top, board, piping, berries, leaves
        return [
          lambert('#ffffff', { map: sideT, roughness: 0.5 }),
          lambert('#ffffff', { map: this.tex(top), roughness: 0.25 }),
          lambert('#d6b35a', { roughness: 0.3, metalness: 0.7 }),
          lambert(choc ? '#6b3a22' : berry ? '#fbe3ea' : '#fbf3e4', { roughness: 0.45 }),
          lambert(choc ? '#2a120a' : berry ? '#c8102e' : '#d81f3a', { roughness: 0.2 }),
          lambert('#3f7a32', { roughness: 0.5 }),
        ];
      }
      case 'loaf': {
        const t = this.tex(crustCanvas());
        return lambert('#ffffff', { map: t, roughness: 0.55 });
      }
      case 'flat': {
        const sesame = p.name.toLowerCase().includes('кунҷид') || hash(p.sku) % 2 === 0;
        const crust = lambert('#ffffff', { map: this.tex(crustCanvas()), roughness: 0.55 });
        return [crust, lambert('#ffffff', { map: this.tex(nonTopCanvas(sesame)), roughness: 0.4 }), lambert('#b8743a')];
      }
      case 'bottle': {
        const water = isWater(p);
        return lambert('#ffffff', {
          map: this.tex(labelCanvas(p, shape)), roughness: water ? 0.08 : 0.22, metalness: water ? 0.1 : 0,
          transparent: water, depthWrite: !water,
        });
      }
      case 'tray': {
        const white = lambert('#232326', { roughness: 0.35 });
        const top = lambert('#ffffff', { map: this.tex(labelCanvas(p, shape)) });
        return [white, white, top, white, white, white];
      }
      default: {
        const label = lambert('#ffffff', { map: this.tex(labelCanvas(p, shape)), roughness: 0.5 });
        if (p.imageUrl) this.loadPhoto(p.imageUrl, label);
        const side = lambert(new THREE.Color().setStyle(productColor(p)).multiplyScalar(0.85), { roughness: 0.5 });
        return shape === 'carton' || shape === 'bag'
          ? [label, label, side, side, label, label]
          : [side, side, side, side, label, label];
      }
    }
  }

  // When the product has a photo, it replaces the drawn label on the front.
  private loadPhoto(url: string, mat: THREE.MeshStandardMaterial) {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      url,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = this.maxAniso;
        mat.map = t;
        mat.needsUpdate = true;
      },
      undefined,
      () => {
        /* keep the drawn label */
      },
    );
  }

  // Places copies of a product in a slot: facings across, rows into the depth, stacks for flat goods.
  private fill(s: Slot, shape: Shape, [w, h, d]: [number, number, number], out: THREE.Matrix4[], colors: THREE.Color[], slots: Slot[], p: Product, prio: number[]) {
    const f = s.face;
    const F = faceMatrix(f);
    const rnd = mulberry(hash(`${p.id}:${f.id}:${s.u}:${s.level}`));
    if (f.kind === 'produce') {
      // a heap of fruit in a tilted crate
      const { color, scale } = fruitLook(p);
      const base = new THREE.Color(color);
      const r = w / 2;
      const cols = Math.floor((s.w - 0.12) / (w * 1.02 * (scale > 1.5 ? 1.2 : 1)));
      const rows = Math.floor((f.depth - 0.12) / (w * 1.02));
      for (let layer = 0; layer < 2; layer++) {
        for (let i = 0; i < cols - layer; i++) {
          for (let j = 0; j < rows - layer; j++) {
            const u = s.u - s.w / 2 + 0.06 + w * 1.02 * (scale > 1.5 ? 1.2 : 1) * (i + 0.5 + layer * 0.5);
            const zz = -0.06 - w * 1.02 * (j + 0.5 + layer * 0.5);
            const y = 0.74 + layer * r * 1.4 + (j / rows) * 0.06;
            const tilt = skinOf(p) === 'banana' ? 0.12 : 0.6;
            tmpQ.setFromEuler(new THREE.Euler(rnd() * tilt, rnd() * Math.PI * 2, rnd() * tilt));
            const k = 0.9 + rnd() * 0.2;
            tmpS.set(scale > 1.5 ? scale * 0.7 * k : k * Math.min(scale, 1.3), k * (scale > 1.5 ? 0.62 : 1), k * (scale > 1.5 ? 0.62 : 1));
            tmpP.set(u, y, zz);
            out.push(F.clone().multiply(tmpM.compose(tmpP, tmpQ, tmpS)));
            colors.push(base.clone().offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.1));
            slots.push(s);
            prio.push((1 - layer) * 10000 + j * 100 + Math.abs(i - (cols - layer - 1) / 2) * 2);
          }
        }
      }
      return;
    }
    const y0 = f.levels[s.level];
    const clear = (s.level + 1 < f.levels.length ? f.levels[s.level + 1] : f.height) - y0 - 0.04;
    const gap = 0.012;
    const across = Math.max(1, Math.floor((s.w - 0.04) / (w + gap)));
    const deep = Math.max(1, Math.min(2, Math.floor((f.depth - 0.08) / (d + gap))));
    const stack = shape === 'loaf' || shape === 'flat' || shape === 'tray' ? Math.max(1, Math.min(shape === 'flat' ? 3 : 2, Math.floor(clear / (h + 0.005)))) : 1;
    const span = across * (w + gap) - gap;
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < deep; j++) {
        for (let k = 0; k < stack; k++) {
          const u = s.u - span / 2 + w / 2 + i * (w + gap) + (rnd() - 0.5) * 0.006;
          const zz = -0.03 - d / 2 - j * (d + gap) - rnd() * 0.01;
          const turn = (rnd() - 0.5) * (shape === 'bottle' ? 3 : 0.06);
          out.push(F.clone().multiply(at(u, y0 + k * (h + 0.004), zz, 1, 1, 1, turn)));
          slots.push(s);
          // top of the stack first, then the front row, then the pack nearest the tag (slot middle)
          prio.push((stack - 1 - k) * 10000 + j * 100 + Math.abs(i - (across - 1) / 2) * 2);
        }
      }
    }
  }

  private buildSigns() {
    const { aisles, faces, produce } = this.layout;
    const lang = () => this.store.lang;
    // one sign over the entrance of each aisle, readable from the front of the store
    for (const a of aisles) {
      if (!a.faces.length) continue;
      const names = () => [...new Set(a.faces.map((f) => catName(f.cat, lang())))].join(' · ');
      const color = this.store.colorOf.get(a.faces[0].cat.id) ?? '#888';
      const sign = this.sign(names, color, String(a.num), 2.4, 0.6);
      sign.position.set(a.x, 2.75, a.z0 - 0.3);
      const back = this.sign(names, color, String(a.num), 2.4, 0.6);
      back.position.set(a.x, 2.75, a.z1 + 0.3);
      back.rotation.y = Math.PI;
    }
    // chiller canopies
    for (const f of faces) {
      if (f.kind !== 'chiller') continue;
      const color = this.store.colorOf.get(f.cat.id) ?? '#888';
      const num = this.store.categories.findIndex((c) => c.id === f.cat.id) + 1;
      const s = this.sign(() => catName(f.cat, lang()), color, String(num), 3.2, 0.5);
      const p = frontPoint(f, 0, 0.12);
      s.position.set(p.x, f.height + 0.25, p.z);
      s.rotation.y = f.rot;
    }
    if (produce) {
      const freshCats = [...new Set(faces.filter((f) => f.kind === 'produce').map((f) => f.cat))];
      const color = this.store.colorOf.get(freshCats[0].id) ?? '#3f9d3a';
      const num = this.store.categories.findIndex((c) => c.id === freshCats[0].id) + 1;
      const name = () => freshCats.map((c) => catName(c, lang())).join(' · ');
      const s1 = this.sign(name, color, String(num), 3.4, 0.7);
      s1.position.set((produce.x0 + produce.x1) / 2, 2.8, produce.z1 - 0.5);
      s1.material.side = THREE.DoubleSide;
    }
  }

  private sign(text: () => string, color: string, num: string, w: number, h: number) {
    const [c] = canvas(1024, Math.round((1024 * h) / w));
    const t = this.tex(c);
    const draw = () => {
      drawSign(c, text(), color, num);
      t.needsUpdate = true;
    };
    draw();
    this.signs.push(draw);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    // hang it from two wires
    const wire = new THREE.Mesh(new THREE.BoxGeometry(0.01, 2, 0.01), lambert('#56565f'));
    for (const k of [-0.4, 0.4]) {
      const ww = wire.clone();
      ww.position.set(k * w, h / 2 + 1, 0);
      m.add(ww);
    }
    this.root.add(m);
    return m;
  }

  // New language: redraw every printed thing.
  relabel() {
    this.signs.forEach((d) => d());
    const tt = this.tagText();
    for (const [pid, v] of this.visuals) {
      const p = this.store.byId.get(pid);
      if (!p) continue;
      drawTag(p, tt, v.tagCanvas);
      v.tagTex.needsUpdate = true;
    }
  }

  // Prices or stock changed (catalog reloaded) without the shelves changing.
  retag(products: Product[]) {
    const tt = this.tagText();
    for (const p of products) {
      const v = this.visuals.get(p.id);
      if (!v) continue;
      drawTag(p, tt, v.tagCanvas);
      v.tagTex.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- interaction
  pick(ndc: THREE.Vector2, far = 3.2): Pick | null {
    this.raycaster.setFromCamera(ndc, this.camera);
    this.raycaster.far = far;
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    // the nearest hit could be a different product's pack in front: always take the first
    for (const h of hits) {
      const mesh = h.object as THREE.InstancedMesh;
      const v = this.visuals.get(mesh.userData.pid);
      if (!v || h.instanceId === undefined) continue;
      // a pack already taken is not on the shelf: look through it
      if (!mesh.userData.tag && v.hidden.includes(h.instanceId)) continue;
      const slot = mesh.userData.tag ? v.tagSlots[h.instanceId] : v.slots[h.instanceId];
      const product = this.store.byId.get(mesh.userData.pid);
      if (!product) continue;
      return { product, slot, mesh, instance: h.instanceId, dist: h.distance };
    }
    return null;
  }

  showHighlight(slot: Slot | null) {
    if (!slot) {
      this.highlight.visible = false;
      return;
    }
    const f = slot.face;
    let y0: number;
    let y1: number;
    if (f.kind === 'produce') {
      y0 = 0.7;
      y1 = 0.95;
    } else {
      y0 = f.levels[slot.level];
      y1 = slot.level + 1 < f.levels.length ? f.levels[slot.level + 1] - 0.05 : f.height - 0.04;
    }
    const m = faceMatrix(f).multiply(at(slot.u, (y0 + y1) / 2, -f.depth / 2 + 0.02, slot.w - 0.04, y1 - y0, f.depth - 0.02));
    this.highlight.matrixAutoUpdate = false;
    this.highlight.matrix.copy(m);
    this.highlight.matrixWorldNeedsUpdate = true;
    this.highlight.visible = true;
  }

  // Each pack in the basket leaves a gap on the shelf; putting it back fills the gap.
  // The pack the shopper is aiming at when they take one: that exact pack leaves the shelf.
  private aim: Pick | null = null;
  aimAt(pick: Pick | null) {
    this.aim = pick;
  }

  private thinShelves(lines: { p: Product; q: number }[]) {
    const q = new Map(lines.map((l) => [l.p.id, l.q]));
    const gone = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const [pid, v] of this.visuals) {
      const n = Math.min(q.get(pid) ?? 0, v.order.length);
      if (n === v.hidden.length) continue;
      while (v.hidden.length < n) {
        const inst = this.packToTake(pid, v);
        v.hidden.push(inst);
        v.mesh.setMatrixAt(inst, gone);
      }
      // putting back: the last pack taken goes back to its own place
      while (v.hidden.length > n) {
        const inst = v.hidden.pop()!;
        v.mesh.setMatrixAt(inst, v.base[inst]);
      }
      v.mesh.instanceMatrix.needsUpdate = true;
    }
    this.aim = null;
  }

  // The aimed pack if it is still there; a click on the price tag takes a pack
  // from that tag's slot; otherwise (basket, search) the next pack in order.
  private packToTake(pid: number, v: ProductVisual): number {
    const a = this.aim;
    const free = (i: number) => i >= 0 && !v.hidden.includes(i);
    if (a && a.product.id === pid) {
      if (a.mesh === v.mesh && free(a.instance)) return a.instance;
      const inSlot = v.order.find((i) => v.slots[i] === a.slot && free(i));
      if (inSlot !== undefined) return inSlot;
    }
    return v.order.find(free)!;
  }

  // A copy of the pack flies from the shelf towards the bottom of the screen.
  flyToBasket(pick: Pick) {
    const v = this.visuals.get(pick.product.id);
    if (!v) return;
    // the shelf has already lost the pack: it flies from the gap it left
    const inst = v.hidden.length ? v.hidden[v.hidden.length - 1] : pick.mesh === v.mesh ? pick.instance : v.slots.indexOf(pick.slot);
    if (inst < 0) return;
    const from = v.base[inst].clone();
    const obj = new THREE.Mesh(v.geo, v.shape === 'fruit' ? lambert(fruitLook(pick.product).color) : v.mat);
    obj.matrixAutoUpdate = false;
    this.scene.add(obj);
    const p0 = new THREE.Vector3();
    const q0 = new THREE.Quaternion();
    const s0 = new THREE.Vector3();
    from.decompose(p0, q0, s0);
    this.anims.push({
      obj, t: 0, dur: 0.38, from,
      step: (k) => {
        const target = this.carrying
          ? this.trolley.localToWorld(new THREE.Vector3(0, 0.75, -0.5))
          : new THREE.Vector3(0.35, -0.42, -0.6).applyMatrix4(this.camera.matrixWorld);
        const e = k * k * (3 - 2 * k);
        const p = p0.clone().lerp(target, e);
        p.y += Math.sin(k * Math.PI) * 0.15;
        const s = s0.clone().multiplyScalar(1 - e * 0.75);
        obj.matrix.compose(p, q0, s);
        obj.matrixWorldNeedsUpdate = true;
      },
    });
  }

  // ---------------------------------------------------------------- trolley
  private buildTrolley(): THREE.Group {
    const g = new THREE.Group();
    const b = new Batch();
    const wire = lambert('#d4d8de', { metalness: 0.85, roughness: 0.28 });
    const red = lambert('#d8232a', { roughness: 0.4 });
    const dark = lambert('#26262a', { roughness: 0.6 });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 6);
    const q = new THREE.Quaternion();
    const rod = (a: number[], c: number[], r = 0.0045, mat: THREE.Material = wire) => {
      const A = new THREE.Vector3(a[0], a[1], a[2]);
      const C = new THREE.Vector3(c[0], c[1], c[2]);
      const dir = C.clone().sub(A);
      const len = dir.length();
      q.setFromUnitVectors(UP, dir.normalize());
      b.add(cyl, mat, new THREE.Matrix4().compose(A.add(C).multiplyScalar(0.5), q, new THREE.Vector3(r, len, r)));
    };
    type P = { z: number; hw: number; y: number };
    const lerp = (a: number, c: number, t: number) => a + (c - a) * t;
    const mix = (a: P, c: P, t: number): P => ({ z: lerp(a.z, c.z, t), hw: lerp(a.hw, c.hw, t), y: lerp(a.y, c.y, t) });
    const rim = (t: number): P => ({ z: lerp(-0.1, -0.92, t), hw: lerp(0.29, 0.24, t), y: lerp(0.98, 0.95, t) });
    const bot = (t: number): P => ({ z: lerp(-0.16, -0.86, t), hw: lerp(0.26, 0.22, t), y: 0.5 });
    // side walls
    for (let i = 0; i <= 14; i++) {
      const r = rim(i / 14);
      const o = bot(i / 14);
      for (const sd of [-1, 1]) rod([sd * o.hw, o.y, o.z], [sd * r.hw, r.y, r.z]);
    }
    for (let k = 0; k <= 4; k++) {
      const p0 = mix(bot(0), rim(0), k / 4);
      const p1 = mix(bot(1), rim(1), k / 4);
      for (const sd of [-1, 1]) rod([sd * p0.hw, p0.y, p0.z], [sd * p1.hw, p1.y, p1.z], k === 4 ? 0.008 : 0.0045);
    }
    // back and front walls
    for (const t of [0, 1]) {
      const r = rim(t);
      const o = bot(t);
      for (let i = 0; i <= 10; i++) {
        const x = -1 + (2 * i) / 10;
        rod([x * o.hw, o.y, o.z], [x * r.hw, r.y, r.z]);
      }
      for (let k = 0; k <= 4; k++) {
        const p = mix(o, r, k / 4);
        rod([-p.hw, p.y, p.z], [p.hw, p.y, p.z], k === 4 ? 0.008 : 0.0045);
      }
    }
    // bottom grid
    for (let i = 0; i <= 8; i++) {
      const x = -1 + (2 * i) / 8;
      rod([x * bot(0).hw, 0.5, bot(0).z], [x * bot(1).hw, 0.5, bot(1).z]);
    }
    for (let k = 0; k <= 10; k++) {
      const o = bot(k / 10);
      rod([-o.hw, 0.5, o.z], [o.hw, 0.5, o.z]);
    }
    // chassis, lower tray, wheels
    for (const sd of [-1, 1]) {
      rod([sd * 0.27, 0.98, -0.08], [sd * 0.25, 0.12, -0.12], 0.011);
      rod([sd * 0.25, 0.12, -0.12], [sd * 0.2, 0.12, -0.95], 0.011);
      rod([sd * 0.22, 0.5, -0.86], [sd * 0.2, 0.12, -0.95], 0.009);
      rod([sd * 0.29, 0.98, -0.1], [sd * 0.31, 1.03, 0.08], 0.01);
    }
    for (let i = 0; i <= 6; i++) rod([-0.22, 0.16, -0.2 - i * 0.11], [0.22, 0.16, -0.2 - i * 0.11], 0.004);
    const wheel = new THREE.CylinderGeometry(0.05, 0.05, 0.035, 14).rotateZ(Math.PI / 2);
    for (const [x, z] of [[-0.25, -0.12], [0.25, -0.12], [-0.2, -0.95], [0.2, -0.95]]) {
      b.add(wheel, dark, at(x, 0.05, z));
      rod([x, 0.12, z], [x, 0.06, z], 0.01, dark);
    }
    // the red handle
    rod([-0.33, 1.03, 0.08], [0.33, 1.03, 0.08], 0.02, red);
    b.build(g);
    // brand plates: on the handle and on the back wall of the basket
    const [pc] = canvas(512, 96);
    brandPlate(pc, BRAND);
    const plateMat = new THREE.MeshBasicMaterial({ map: this.tex(pc), toneMapped: false });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.078), plateMat);
    plate.position.set(0, 1.0, 0.105);
    plate.rotation.x = -0.35;
    g.add(plate, this.cartLoad);
    this.hands = this.buildHands();
    g.add(this.hands);
    return g;
  }

  // The shopper's own arms and hands gripping the handle (trolley space: the eye is at z = +0.7).
  private buildHands(): THREE.Group {
    const g = new THREE.Group();
    const b = new Batch();
    const skin = lambert('#e2b08c', { roughness: 0.55 });
    const sleeve = lambert('#2c3f5e', { roughness: 0.8 });
    const cuff = lambert('#1f2d44', { roughness: 0.8 });
    const seg = (a: number[], c: number[], r: number, mat: THREE.Material) => {
      const A = new THREE.Vector3(a[0], a[1], a[2]);
      const C = new THREE.Vector3(c[0], c[1], c[2]);
      const dir = C.clone().sub(A);
      const len = dir.length();
      const geo = new THREE.CapsuleGeometry(r, Math.max(0.001, len), 4, 10);
      const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
      b.add(geo, mat, new THREE.Matrix4().compose(A.add(C).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
    };
    for (const sd of [-1, 1]) {
      const hx = sd * 0.18;
      // upper arm and forearm in sleeves, a cuff at the wrist
      seg([sd * 0.21, 1.4, 0.74], [sd * 0.26, 1.16, 0.5], 0.05, sleeve);
      seg([sd * 0.26, 1.16, 0.5], [hx * 1.05, 1.075, 0.16], 0.043, sleeve);
      seg([hx * 1.06, 1.078, 0.19], [hx * 1.04, 1.072, 0.15], 0.047, cuff);
      // palm on top of the bar, fingers curled over its far side, thumb underneath
      seg([hx - 0.045, 1.062, 0.1], [hx + 0.045, 1.062, 0.1], 0.034, skin);
      for (let f = 0; f < 4; f++) {
        const fx = hx - 0.036 + f * 0.024;
        seg([fx, 1.062, 0.075], [fx, 1.045, 0.052], 0.0125, skin);
        seg([fx, 1.045, 0.052], [fx, 1.018, 0.06], 0.0115, skin);
      }
      seg([hx - sd * 0.05, 1.05, 0.1], [hx - sd * 0.075, 1.015, 0.075], 0.014, skin);
    }
    b.build(g);
    return g;
  }

  // The cashier at till i scans goods (null: everybody rests).
  setScanning(i: number | null) {
    this.decor?.setScanning(i);
  }

  // Where the other shoppers stand, so you cannot walk through them.
  shopperBodies() {
    return this.shoppers?.bodies() ?? [];
  }

  // Floor area of the parked trolley, so you cannot walk through it.
  parkedRect() {
    if (this.carrying) return null;
    const { x, z, yaw } = this.parked;
    const cx = x - Math.sin(yaw) * 0.5;
    const cz = z - Math.cos(yaw) * 0.5;
    const r = 0.42;
    return { x0: cx - r, z0: cz - r, x1: cx + r, z1: cz + r };
  }

  // Leave the trolley where it stands, or take it back when it is near.
  toggleCart(eye: { x: number; z: number; yaw: number }): 'park' | 'take' | 'far' {
    if (this.carrying) {
      this.carrying = false;
      this.parked = { x: this.trolley.position.x, z: this.trolley.position.z, yaw: this.trolley.rotation.y };
      return 'park';
    }
    if (Math.hypot(eye.x - this.parked.x, eye.z - this.parked.z) > 2) return 'far';
    this.carrying = true;
    this.cartYaw = eye.yaw;
    return 'take';
  }

  // Piles the basket's goods into the trolley.
  setCart(lines: { p: Product; q: number }[]) {
    this.thinShelves(lines);
    for (const c of [...this.cartLoad.children]) {
      this.cartLoad.remove(c);
      (c as THREE.InstancedMesh).dispose?.();
    }
    const cols = 4;
    const rows = 6;
    const hm = new Array(cols * rows).fill(0.51);
    const per = new Map<number, THREE.Matrix4[]>();
    const tint = new Map<number, THREE.Color[]>();
    let turn = 0;
    outer: for (const { p, q } of lines) {
      const v = this.visuals.get(p.id);
      if (!v) continue;
      const shape = v.shape;
      const [, h, d] = dimsOf(shape, p);
      const n = shape === 'fruit' ? Math.min(16, q * 4) : Math.min(8, q);
      const rnd = mulberry(hash(`cart:${p.id}`));
      for (let i = 0; i < n; i++) {
        // lowest cell, scanning from a rotating start so goods spread out
        let best = -1;
        for (let k = 0; k < hm.length; k++) {
          const c = (k + turn) % hm.length;
          if (best < 0 || hm[c] < hm[best] - 0.01) best = c;
        }
        turn += 5;
        if (hm[best] > 0.98) break outer;
        const cx = -0.18 + (best % cols) * 0.12 + (rnd() - 0.5) * 0.03;
        const cz = -0.22 - Math.floor(best / cols) * 0.115 + (rnd() - 0.5) * 0.03;
        const lie = shape === 'box' || shape === 'carton' || shape === 'bag' || shape === 'bar' || shape === 'bottle';
        const yaw = rnd() * Math.PI * 2;
        const m = new THREE.Matrix4();
        if (lie) {
          // lying on its back, label up
          const rot = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2 + (rnd() - 0.5) * 0.3));
          m.makeTranslation(cx, hm[best] + d / 2, cz).multiply(rot).multiply(new THREE.Matrix4().makeTranslation(0, -h / 2, 0));
          hm[best] += d * 0.95;
        } else {
          const k = shape === 'fruit' ? 0.9 + rnd() * 0.2 : 1;
          m.compose(new THREE.Vector3(cx, hm[best] - (shape === 'fruit' ? h * 0.15 : 0), cz), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.4, yaw, (rnd() - 0.5) * 0.4)), new THREE.Vector3(k, k, k));
          hm[best] += h * (shape === 'fruit' ? 0.75 : 0.95);
        }
        if (!per.has(p.id)) per.set(p.id, []);
        per.get(p.id)!.push(m);
        if (shape === 'fruit') {
          if (!tint.has(p.id)) tint.set(p.id, []);
          tint.get(p.id)!.push(new THREE.Color(fruitLook(p).color).offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.1));
        }
      }
    }
    for (const [pid, ms] of per) {
      const v = this.visuals.get(pid)!;
      const mesh = new THREE.InstancedMesh(v.geo, v.mat, ms.length);
      ms.forEach((m, i) => mesh.setMatrixAt(i, m));
      tint.get(pid)?.forEach((c, i) => mesh.setColorAt(i, c));
      mesh.frustumCulled = false;
      this.cartLoad.add(mesh);
    }
  }

  private moveTrolley(dt: number, eye: { x: number; z: number; yaw: number }) {
    if (this.hands) this.hands.visible = this.carrying;
    if (!this.carrying) {
      this.trolley.position.set(this.parked.x, 0, this.parked.z);
      this.trolley.rotation.y = this.parked.yaw;
      return;
    }
    let d = eye.yaw - this.cartYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    // follows the view closely, so it never swings outside the collision circles
    this.cartYaw += d * Math.min(1, dt * 30);
    const off = 0.7;
    this.trolley.position.set(eye.x - Math.sin(this.cartYaw) * off, 0, eye.z - Math.cos(this.cartYaw) * off);
    this.trolley.rotation.y = this.cartYaw;
  }

  // ---------------------------------------------------------------- route
  setRoute(pts: { x: number; z: number }[] | null) {
    this.routePts = pts ?? [];
    this.routeEnd.visible = !!pts && pts.length > 0;
    if (pts?.length) {
      const e = pts[pts.length - 1];
      this.routeEnd.position.set(e.x, 0, e.z);
    }
    this.layRoute();
  }

  private layRoute() {
    const pts = this.routePts;
    let n = 0;
    if (pts.length > 1) {
      const stepLen = 0.75;
      let carry = (this.routePhase % 1) * stepLen + 0.6;
      for (let i = 1; i < pts.length && n < 400; i++) {
        const a = pts[i - 1];
        const b2 = pts[i];
        const dx = b2.x - a.x;
        const dz = b2.z - a.z;
        const len = Math.hypot(dx, dz);
        const ang = Math.atan2(-dx, -dz);
        let s = carry;
        for (; s < len && n < 400; s += stepLen) {
          const x = a.x + (dx * s) / len;
          const z = a.z + (dz * s) / len;
          this.route.setMatrixAt(n++, at(x, 0.012, z, 1, 1, 1, ang));
        }
        carry = s - len;
      }
    }
    this.route.count = n;
    this.route.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- frame
  update(dt: number, eye: { x: number; z: number; yaw: number; pitch: number; bob: number }) {
    this.camera.position.set(eye.x, EYE + eye.bob, eye.z);
    this.camera.rotation.set(eye.pitch, eye.yaw, 0);
    this.camera.updateMatrixWorld();
    this.moveTrolley(dt, eye);
    this.time += dt;
    this.decor?.update(this.time, dt);
    this.outside?.update(this.time, dt);
    if (this.doorLeaves.length && this.layout) {
      const d = this.layout.door;
      const c = this.camera.position;
      const near = c.x > d.x0 - 1.5 && c.x < d.x1 + 1.5 && c.z > -3 && c.z < 3;
      this.doorOpen += ((near ? 1 : 0) - this.doorOpen) * Math.min(1, dt * 4);
      for (const l of this.doorLeaves) l.mesh.position.x = l.shut + (l.open - l.shut) * this.doorOpen;
    }
    this.shoppers?.update(dt, this.time, eye);
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      a.step(k);
      if (k >= 1) {
        this.scene.remove(a.obj);
        this.anims.splice(i, 1);
      }
    }
    if (this.routePts.length > 1) {
      this.routePhase += dt * 1.2;
      this.layRoute();
      const pin = this.routeEnd.getObjectByName('pin')!;
      pin.position.y = 2.1 + Math.sin(this.routePhase * 3) * 0.08;
      pin.rotation.y += dt * 2;
    }
    if (this.hq) {
      // keep the shadow box centred on the camera, a little ahead of it
      const c = this.camera.position;
      this.sun.target.position.set(c.x, 0, c.z - 4);
      this.sun.position.set(c.x + 6, 22, c.z + 4);
    }
    this.renderer.render(this.scene, this.camera);
  }
}

function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Which skin a fruit gets: citrus is pored, melons striped, the rest smooth.
function skinOf(p: Product): 'smooth' | 'pored' | 'striped' | 'banana' {
  const n = p.name.toLowerCase();
  const has = (...w: string[]) => w.some((x) => n.includes(x));
  if (has('banan', 'банан')) return 'banana';
  if (has('limon', 'lemon', 'лимон', 'лимӯ', 'apelsin', 'orange', 'апельс', 'mandarin', 'мандарин')) return 'pored';
  if (has('tarvuz', 'арбуз', 'qovun', 'melon', 'дын', 'харбуз', 'watermelon')) return 'striped';
  return 'smooth';
}

// A bunch of five curved, five-sided bananas joined at a stem, with dark tips
// (vertex colours; the instance colour tints the yellow).
function bananaBunch(w: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const L = w * 2.2;
  const R = w * 0.2;
  for (let i = 0; i < 5; i++) {
    const fan = (i - 2) * 0.05;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const a = -0.9 + t * 1.5; // a curve bending upwards
      pts.push(new THREE.Vector3(Math.sin(a) * L * 0.55, (1 - Math.cos(a)) * L * 0.38 - L * 0.06, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.TubeGeometry(curve, 20, R, 5, false);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Vector3();
    const v = new THREE.Vector3();
    const tubular = 20;
    const radial = 5;
    for (let seg = 0; seg <= tubular; seg++) {
      const t = seg / tubular;
      curve.getPointAt(t, c);
      // thin at both ends, thickest just past the middle
      const k = Math.max(0.12, Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.6);
      for (let r = 0; r <= radial; r++) {
        const idx = seg * (radial + 1) + r;
        v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c);
        pos.setXYZ(idx, v.x, v.y, v.z);
        const tip = t < 0.08 || t > 0.95 ? 0.28 : t < 0.15 ? 0.7 : 1;
        col[idx * 3] = tip;
        col[idx * 3 + 1] = tip * (tip < 1 ? 0.8 : 1);
        col[idx * 3 + 2] = tip * (tip < 1 ? 0.6 : 1);
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.rotateY(fan);
    g.translate(0, R * 1.1 + Math.abs(i - 2) * R * 0.25, (i - 2) * R * 1.95);
    parts.push(g.toNonIndexed());
  }
  const stem = new THREE.CylinderGeometry(R * 0.5, R * 0.6, R * 2.2, 6).toNonIndexed();
  stem.rotateZ(Math.PI / 2);
  stem.translate(-L * 0.5, R * 1.6, 0);
  const sc = new Float32Array(stem.attributes.position.count * 3).fill(0.35);
  stem.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  stem.deleteAttribute('uv');
  parts.forEach((p) => p.deleteAttribute('uv'));
  const merged = mergeGeometries([...parts, stem])!;
  merged.computeBoundingSphere();
  return merged;
}

// A real-looking cake: cream sides and a glazed top, piped rosettes round the rim and the base,
// berries with mint leaves on top, on a gold cake board. One geometry group per material.
function cakeGeometry(w: number, h: number): THREE.BufferGeometry {
  const r = w / 2 - 0.012;
  const side = new THREE.CylinderGeometry(r, r, h, 40, 1, true).translate(0, h / 2 + 0.006, 0);
  const top = new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, h + 0.006, 0);
  const board = new THREE.CylinderGeometry(w / 2 + 0.01, w / 2 + 0.01, 0.006, 40).translate(0, 0.003, 0);
  const piping: THREE.BufferGeometry[] = [];
  const rosette = new THREE.SphereGeometry(0.013, 8, 6);
  for (const [y, rr, n] of [[h + 0.006, r * 0.86, 14], [0.012, r + 0.004, 18]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      piping.push(rosette.clone().scale(1, 0.8, 1).translate(Math.cos(a) * rr, y + 0.004, Math.sin(a) * rr));
    }
  }
  const berries: THREE.BufferGeometry[] = [];
  const leaves: THREE.BufferGeometry[] = [];
  const berry = new THREE.SphereGeometry(0.011, 8, 6);
  const leaf = new THREE.SphereGeometry(0.008, 6, 4).scale(1.6, 0.3, 0.8);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const rr = r * 0.86;
    berries.push(berry.clone().scale(1, 1.15, 1).translate(Math.cos(a) * rr, h + 0.03, Math.sin(a) * rr));
    leaves.push(leaf.clone().rotateY(a).translate(Math.cos(a) * rr * 0.9, h + 0.026, Math.sin(a) * rr * 0.9));
  }
  berries.push(berry.clone().scale(1.4, 1.5, 1.4).translate(0, h + 0.02, 0));
  const strip = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => g.toNonIndexed()))!;
  const parts = [side, top, board, strip(piping), strip(berries), strip(leaves)].map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
    return n;
  });
  return mergeGeometries(parts, true)!;
}
