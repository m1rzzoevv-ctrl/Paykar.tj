import * as THREE from 'three';
import { WRAP_COUNT, bottle5Geometry, caseCanvas, laneCanvas, promoCanvas, waterLabelCanvas, wrapCanvas } from './checkout';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { Product } from '../api';
import type { Store } from '../store';
import { catName, money } from '../i18n';
import { frontPoint, isDoored, type Face, type Layout, type Rect, type Slot } from './layout';
import { at, Batch, faceMatrix, lambert, tmpM, tmpP, tmpQ, tmpS, UP } from './util';
import { buildDecor, type Decor } from './decor';
import { buildShoppers, type Shoppers } from './shoppers';
import { clothMat, skinMat } from './people';
import { buildExtras } from './extras';
import { houseGeometry } from './packs';
import { buildOutside, type Outside } from './outside';
import {
  brandPlate, canvas, dimsOf, pegboardCanvas, drawBoard, drawPoster, drawSign, drawTag, floorCanvas, fruitLook, fruitSkinCanvas, cakeCanvas, isWater, crustCanvas, nonTopCanvas, hash, labelCanvas, productColor,
  shadowCanvas, latticeCanvas, shapeOf, type Shape, type TagText,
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
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // filmic contrast: deep shadows, warm highlights, nothing washed out
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.82;
    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.camera = new THREE.PerspectiveCamera(store.settings.fov, 1, 0.05, 90);
    this.camera.rotation.order = 'YXZ';
    // a winter evening outside the windows
    this.scene.background = new THREE.Color('#1c2433');
    // a warm, dim haze gives the long aisles depth
    this.scene.fog = new THREE.Fog('#3b342d', 14, 52);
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
    this.scene.environmentIntensity = 0.32;
    // little fill: the light comes from the ceiling lamps, the floor stays in shade
    this.scene.add(new THREE.HemisphereLight('#ffeedd', '#2a241f', 0.42));
    const sun = new THREE.DirectionalLight('#ffe6c4', 1.9);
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
    r.shadowMap.type = THREE.PCFSoftShadowMap;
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

  // ---- the film: ambient occlusion in corners and under shelves, a glow on the lamps,
  // and a soft vignette with a little grain, like a real camera ----
  private composer: EffectComposer | null = null;
  private ao: GTAOPass | null = null;
  private frameNo = 0;
  private bloom: UnrealBloomPass | null = null;
  // frame-time watch, so walking stays smooth: it starts without ambient occlusion, adds it
  // only on a fast computer, and on a slow one switches the glow and then the shadows off.
  // level 0: everything; 1: no occlusion (the start); 2: no glow; 3: no shadows.
  private slow = { t: 0, n: 0, sum: 0, level: 1, raised: false };
  private watchSpeed(dt: number) {
    const w = this.slow;
    w.t += dt;
    w.n++;
    w.sum += dt;
    if (w.t < 2) return;
    const avg = w.sum / w.n;
    w.t = w.n = w.sum = 0;
    if (avg > 1 / 45 && w.level < 3) {
      w.level++;
      if (w.level === 1 && this.ao) this.ao.enabled = false;
      else if (w.level === 2 && this.bloom) this.bloom.enabled = false;
      else if (w.level === 3) {
        this.sun.castShadow = false;
        this.renderer.shadowMap.enabled = false;
        this.scene.traverse((o) => {
          const m = (o as THREE.Mesh).material;
          if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
        });
      }
    } else if (avg < 1 / 58 && w.level === 1 && !w.raised && this.ao) {
      // plenty of time to spare: add the occlusion, once
      w.raised = true;
      w.level = 0;
      this.ao.enabled = true;
    }
  }
  private grain: ShaderPass | null = null;
  private size = { w: 1, h: 1 };
  private film() {
    if (this.composer) return this.composer;
    const { w, h } = this.size;
    const pr = this.renderer.getPixelRatio();
    const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 2 });
    const c = new EffectComposer(this.renderer, rt);
    c.addPass(new RenderPass(this.scene, this.camera));
    const ao = new GTAOPass(this.scene, this.camera, w, h);
    ao.output = GTAOPass.OUTPUT.Default;
    ao.blendIntensity = 1;
    ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 8, distanceFallOff: 1 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 });
    // the occlusion is soft, so it is worked out at half size: a quarter of the cost
    const aoSize = ao.setSize.bind(ao);
    ao.setSize = (w2: number, h2: number) => aoSize(Math.ceil(w2 / 2), Math.ceil(h2 / 2));
    ao.enabled = this.slow.level === 0;
    c.addPass(ao);
    this.ao = ao;
    // only the lamps (brighter than white) glow; signs and labels stay crisp
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.4, 0.5, 1.1);
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    this.grain = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, t: { value: 0 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float t;varying vec2 vUv;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t)*43758.5453);}
        void main(){vec4 c=texture2D(tDiffuse,vUv);vec2 d=vUv-.5;
          float v=smoothstep(.85,.25,length(d*vec2(1.15,1.)));
          c.rgb*=mix(.62,1.,v);
          c.rgb+= (h(vUv*1000.)-.5)*.025;
          gl_FragColor=c;}`,
    });
    c.addPass(this.grain);
    c.setSize(w, h);
    this.composer = c;
    return c;
  }

  resize(w: number, h: number) {
    this.size = { w, h };
    this.composer?.setSize(w, h);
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
    this.root.add(buildExtras(layout, (c) => this.tex(c)));
    this.outside = buildOutside(layout, (c) => this.tex(c));
    this.root.add(this.outside.group);
    this.castShadows();
    this.setupShadows();
    // compile every shader in the background now, not in the middle of the first steps
    void this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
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
    // a long shop window east of the door looks out on the street
    const wx0 = door.x1 + 3;
    const wx1 = W - 2;
    const wy0 = 1.35;
    const wy1 = 3.4;
    b.add(box, wall, at(door.x0 / 2, H / 2, 0.1, door.x0, H, 0.2));
    b.add(box, wall, at((door.x1 + wx0) / 2, H / 2, 0.1, wx0 - door.x1, H, 0.2));
    b.add(box, wall, at((wx0 + wx1) / 2, wy0 / 2, 0.1, wx1 - wx0, wy0, 0.2));
    b.add(box, wall, at((wx0 + wx1) / 2, (H + wy1) / 2, 0.1, wx1 - wx0, H - wy1, 0.2));
    b.add(box, wall, at((wx1 + W) / 2, H / 2, 0.1, W - wx1, H, 0.2));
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
      seg(-0.3, door.x0, 0, H + 0.6);
      seg(door.x1, wx0, 0, H + 0.6);
      seg(wx1, W + 0.3, 0, H + 0.6);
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
      this.board(BRAND, 6.5, 1.25, dc + 6, H - 0.4, zO + 0.04, 0, 'Супермаркет · 24/7', '#c41f28');
      // opening hours plate by the door
      this.board('08:00 – 23:00', 0.9, 0.35, door.x1 + 0.7, 1.6, zO + 0.04, 0, undefined, '#ffffff', '#2e3136');
    }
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
    if (f.kind === 'rack') return; // the till racks are built with the tills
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
      if (f.outer) {
        add(mats.white, 0, f.height / 2, -d - 0.012, L, f.height, 0.02);
        // a printed mural of fresh goods on the back, facing the fresh zone
        const mural = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.2, f.height - 0.3), new THREE.MeshStandardMaterial({ map: this.tex(muralCanvas(L)), roughness: 0.7 }));
        mural.applyMatrix4(M.clone().multiply(at(0, f.height / 2 + 0.05, -d - 0.024)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
        this.root.add(mural);
      }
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
      if (isDoored(f.cat)) {
        // an upright fridge: black frame, glass doors with long handles, a lit header
        const doors = Math.max(1, Math.round(L / 0.75));
        const dw = L / doors;
        add(mats.frame, 0, 0.17, 0.03, L, 0.34, 0.06);
        add(mats.frame, 0, f.height + 0.03, 0.03, L, 0.06, 0.06);
        add(mats.fridgeHead, 0, f.height + 0.2, 0.065, L - 0.04, 0.26, 0.02);
        for (let k = 0; k <= doors; k++) add(mats.frame, -L / 2 + dw * k, (f.height + 0.34) / 2, 0.03, 0.05, f.height - 0.34, 0.06);
        for (let k = 0; k < doors; k++) {
          const u = -L / 2 + dw * (k + 0.5);
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(dw - 0.06, f.height - 0.42), mats.glass);
          pane.applyMatrix4(M.clone().multiply(at(u, (f.height + 0.34) / 2, 0.055)));
          this.root.add(pane);
          // the handle on the opening side
          add(mats.steel, u + (k % 2 ? -1 : 1) * (dw / 2 - 0.07), 1.15, 0.085, 0.022, 0.75, 0.022);
        }
      } else {
        // a lip at the bottom front (open chiller)
        add(mats.white, 0, 0.3, 0.02, L - 0.12, 0.12, 0.04);
      }
    } else {
      // produce: a graphite stand with a carved wooden lattice front, an oak lip for the
      // price cards, dark green crates heaped with goods and a wooden back riser
      add(mats.frame, 0, 0.33, -d / 2, L, 0.66, d);
      add(mats.lattice, 0, 0.36, 0.004, L - 0.08, 0.5, 0.01);
      add(mats.frame, 0, 0.05, 0.002, L, 0.1, 0.02);
      add(mats.oak, 0, 0.68, -d / 2, L + 0.04, 0.04, d + 0.06);
      add(mats.oak, 0, 0.74, 0.015, L + 0.04, 0.1, 0.03);
      add(mats.oak, 0, 0.95, -d + 0.02, L + 0.04, 0.5, 0.04);
      for (let k = 0; k < Math.round(L / f.bay); k++) {
        const u = -L / 2 + f.bay * (k + 0.5);
        add(mats.crate, u, 0.72, -d / 2, f.bay - 0.06, 0.04, d - 0.08);
        for (const e of [-1, 1]) add(mats.crate, u + e * (f.bay / 2 - 0.05), 0.79, -d / 2, 0.025, 0.12, d - 0.08);
        add(mats.crate, u, 0.79, -d + 0.06, f.bay - 0.06, 0.12, 0.025);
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
        oak: lambert('#9a6a3c', { roughness: 0.6 }),
        lattice: (() => {
          const t = this.tex(latticeCanvas());
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(4, 1);
          return lambert('#ffffff', { map: t, roughness: 0.7 });
        })(),
        crate: lambert('#1d4d33', { roughness: 0.6 }),
        crateEdge: lambert('#163b28', { roughness: 0.6 }),
        fridgeHead: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.7, 1.9) }),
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
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
    const m = this.mats();
    // graphite cabinets with a light grey worktop, as in a real hypermarket
    const body = lambert('#4a4d53', { roughness: 0.55, metalness: 0.15 });
    const top = lambert('#9ea1a6', { roughness: 0.35, metalness: 0.2 });
    const plexi = new THREE.MeshStandardMaterial({ color: '#e8f3f7', transparent: true, opacity: 0.18, roughness: 0.04, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
    const bottle = bottle5Geometry();
    const waterM = new THREE.MeshStandardMaterial({ color: '#bfdcef', roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.55 });
    const labelM = lambert('#ffffff', { map: this.tex(waterLabelCanvas()), roughness: 0.4 });
    const capM = lambert('#1565c0', { roughness: 0.4 });
    const band = new THREE.CylinderGeometry(0.1, 0.1, 0.09, 14, 1, true);
    const capG = new THREE.CylinderGeometry(0.026, 0.026, 0.03, 10);
    const rubber = lambert('#121214', { roughness: 0.75 });
    const scanGlass = lambert('#0f1a1c', { roughness: 0.08, metalness: 0.3, emissive: '#0b3b2c', emissiveIntensity: 0.6 });
    const kick = lambert('#3a3b40', { roughness: 0.6 });
    const shelfMat = lambert('#f1f1f3', { roughness: 0.45 });
    const lit = new THREE.MeshBasicMaterial({ color: '#cfffe0', toneMapped: false });
    const wraps = Array.from({ length: WRAP_COUNT }, (_, i) => lambert('#ffffff', { map: this.tex(wrapCanvas(i)), roughness: 0.35 }));
    for (const t of this.layout.tills) {
      const x = t.x;
      const len = t.z0 - t.z1;
      const cz = (t.z0 + t.z1) / 2;
      // cabinet: light grey panels, dark plinth, a red brand line along the lane side
      // the cashier's half is closed; the lane half has an open shelf of 5 L water under the belt
      b.add(box, body, at(x - 0.17, 0.45, cz, 0.34, 0.78, len - 0.02));
      b.add(box, body, at(x + 0.17, 0.68, cz, 0.34, 0.32, len - 0.02));
      b.add(box, kick, at(x, 0.04, cz, 0.64, 0.08, len - 0.06));
      b.add(box, kick, at(x + 0.17, 0.085, cz, 0.34, 0.01, len - 0.06));
      for (let k = 0, n = Math.floor((len - 0.2) / 0.21); k < n; k++) {
        const bz = t.z1 + 0.15 + k * 0.21;
        b.add(bottle, waterM, at(x + 0.19, 0.09, bz, 1, 1, 1, k * 0.7));
        b.add(band, labelM, at(x + 0.19, 0.23, bz, 1, 1, 1, k * 1.3));
        b.add(capG, capM, at(x + 0.19, 0.415, bz));
      }
      // a plexiglass screen between the cashier and the shopper, open at the bottom for goods
      b.add(box, plexi, at(x + 0.345, 1.36, t.z0 - 0.68, 0.006, 0.7, 0.72));
      for (const zz of [t.z0 - 1.04, t.z0 - 0.32]) b.add(box, m.steel, at(x + 0.345, 1.29, zz, 0.015, 0.84, 0.015));
      b.add(box, m.basket, at(x + 0.343, 0.7, cz, 0.008, 0.05, len - 0.04));
      b.add(box, m.basket, at(x - 0.343, 0.7, cz, 0.008, 0.05, len - 0.04));
      // stone-dark worktop
      b.add(box, top, at(x, 0.855, cz, 0.74, 0.03, len));
      // conveyor belt with steel side rails and end rollers
      const bz0 = t.z1 + 0.06;
      const bz1 = t.z0 - 1.05;
      const bl = bz1 - bz0;
      b.add(box, rubber, at(x + 0.03, 0.877, (bz0 + bz1) / 2, 0.46, 0.014, bl));
      for (const e of [-1, 1]) b.add(box, m.steel, at(x + 0.03 + e * 0.25, 0.89, (bz0 + bz1) / 2, 0.03, 0.04, bl));
      for (const zz of [bz0, bz1]) b.add(cyl, m.steel, new THREE.Matrix4().compose(new THREE.Vector3(x + 0.03, 0.877, zz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2), new THREE.Vector3(0.018, 0.46, 0.018)));
      // a grey divider bar lying on the belt
      b.add(box, kick, at(x + 0.03, 0.9, bz0 + bl * 0.45, 0.4, 0.03, 0.04));
      // flat-bed scanner in front of the cashier, and its upright window
      b.add(box, m.steel, at(x - 0.02, 0.872, t.z0 - 0.78, 0.42, 0.006, 0.4));
      b.add(box, scanGlass, at(x - 0.02, 0.877, t.z0 - 0.78, 0.3, 0.006, 0.26));
      b.add(box, kick, at(x - 0.27, 0.97, t.z0 - 0.78, 0.06, 0.22, 0.34));
      b.add(box, scanGlass, at(x - 0.238, 0.98, t.z0 - 0.78, 0.004, 0.14, 0.24));
      // bagging well at the end
      b.add(box, m.steel, at(x + 0.03, 0.83, t.z0 - 0.3, 0.6, 0.02, 0.5));
      for (const e of [-1, 1]) b.add(box, m.steel, at(x + 0.03 + e * 0.3, 0.88, t.z0 - 0.3, 0.02, 0.08, 0.5));
      b.add(box, m.steel, at(x + 0.03, 0.88, t.z0 - 0.05, 0.6, 0.08, 0.02));
      // cashier's monitor on an arm (faces the cashier, west) and the small display for the shopper
      b.add(box, m.steel, at(x - 0.18, 1.0, t.z0 - 0.38, 0.04, 0.26, 0.04));
      b.add(box, kick, at(x - 0.2, 1.22, t.z0 - 0.38, 0.05, 0.27, 0.38));
      b.add(box, m.screen, at(x - 0.226, 1.22, t.z0 - 0.38, 0.004, 0.23, 0.34));
      b.add(box, m.steel, at(x + 0.2, 0.98, t.z0 - 0.45, 0.03, 0.22, 0.03));
      b.add(box, kick, at(x + 0.21, 1.12, t.z0 - 0.45, 0.04, 0.14, 0.2));
      b.add(box, m.screen, at(x + 0.232, 1.12, t.z0 - 0.45, 0.004, 0.11, 0.17));
      // card terminal on a swivel stand at the lane edge
      b.add(box, m.steel, at(x + 0.3, 0.93, t.z0 - 1.05, 0.03, 0.12, 0.03));
      b.add(box, kick, at(x + 0.3, 1.01, t.z0 - 1.05, 0.08, 0.04, 0.15));
      b.add(box, m.screen, at(x + 0.341, 1.02, t.z0 - 1.07, 0.003, 0.02, 0.06));
      // cash drawer on the cashier's side
      b.add(box, kick, at(x - 0.343, 0.72, t.z0 - 0.75, 0.01, 0.12, 0.42));
      // the lane pole and its "open" light
      b.add(box, m.steel, at(x - 0.3, 1.2, t.z1 + 0.12, 0.05, 2.4, 0.05));
      b.add(box, lit, at(x - 0.3, 2.04, t.z1 + 0.12, 0.07, 0.07, 0.07));
      // sweets rack at the head of the counter, facing the queue in the lane (east)
      const rz = t.z1 - 0.27;
      const rd = 0.42;
      b.add(box, kick, at(x - 0.1, 0.72, rz, 0.04, 1.44, rd));
      b.add(box, kick, at(x + 0.05, 0.05, rz, 0.34, 0.1, rd));
      for (const e of [-1, 1]) b.add(box, shelfMat, at(x + 0.06, 0.74, rz + e * (rd / 2 - 0.01), 0.36, 1.4, 0.02));
      for (let k = 0; k < 5; k++) {
        const y = 0.18 + k * 0.26;
        const depth = 0.34 - k * 0.035; // upper trays are shallower, like steps
        b.add(box, shelfMat, at(x - 0.08 + depth / 2, y, rz, depth, 0.012, rd - 0.03));
        b.add(box, m.basket, at(x - 0.08 + depth, y + 0.025, rz, 0.01, 0.05, rd - 0.03));
        // the chocolate bars themselves are catalog goods, stocked as slots of the rack face
        if (this.layout.faces.some((f) => f.kind === 'rack')) continue;
        for (let row = 0; row < 3; row++) {
          const px = x - 0.08 + depth - 0.03 - row * (depth / 3.2);
          for (let j = 0; j < 3; j++) {
            const w = wraps[(k * 2 + j + row + t.num) % wraps.length];
            const pz = rz - rd / 2 + 0.075 + j * 0.13;
            b.add(box, w, at(px, y + 0.035 + row * 0.012, pz, 0.022, 0.055, 0.115));
          }
        }
      }
    }
    // lit lane number boxes, readable from the queue (north) and from the exit (south)
    for (const t of this.layout.tills) {
      const draw = (c: HTMLCanvasElement) => {
        const fresh = laneCanvas(t.num, this.store.t('till.one'));
        c.getContext('2d')!.drawImage(fresh, 0, 0);
      };
      const [c] = canvas(256, 256);
      draw(c);
      const tx = this.tex(c);
      this.signs.push(() => {
        draw(c);
        tx.needsUpdate = true;
      });
      const mat = new THREE.MeshBasicMaterial({ map: tx, toneMapped: false });
      const g = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.07), m.frame);
      g.add(frame);
      for (const side of [1, -1]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat);
        p.position.z = side * 0.036;
        p.rotation.y = side > 0 ? 0 : Math.PI;
        g.add(p);
      }
      g.position.set(t.x - 0.3, 2.62, t.z1 + 0.12);
      this.root.add(g);
    }
    // "KASSA" board over the till line
    const tl = this.layout.tills;
    // two faces back to back, so the word reads right from both sides
    for (const [dz, rot] of [[0.01, 0], [-0.01, Math.PI]]) {
      this.board(() => this.store.t('guide.tills').toUpperCase(), 4.2, 0.7, (tl[0].x + tl[tl.length - 1].x) / 2, 3.15, -5.2 + dz, rot, undefined, '#3b3b42');
    }
    // a stack of red baskets by the door
    const { door } = this.layout;
    for (let k = 0; k < 6; k++) b.add(box, m.basket, at(door.x1 + 0.6, 0.15 + k * 0.07, -0.7, 0.45, 0.06, 0.32));
    b.add(box, m.basket, at(door.x1 + 0.6, 0.06, -0.7, 0.45, 0.12, 0.32));
    this.buildHall(b);
  }

  // The front hall: 5 L water and drinks on pallets, the trolley bay, hanging price boards.
  private buildHall(b: Batch) {
    const { hall, H } = this.layout;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const m = this.mats();
    const pallet = lambert('#b99466', { roughness: 0.8 });
    const card = lambert('#c9a878', { roughness: 0.85 });
    const pallet3 = (r: Rect) => {
      const cx = (r.x0 + r.x1) / 2;
      const cz = (r.z0 + r.z1) / 2;
      const w = r.x1 - r.x0;
      const d = r.z1 - r.z0;
      b.add(box, pallet, at(cx, 0.135, cz, w, 0.03, d));
      for (const e of [-1, 0, 1]) b.add(box, pallet, at(cx, 0.06, cz + e * (d / 2 - 0.05), w, 0.09, 0.1));
      b.add(box, pallet, at(cx, 0.01, cz, w, 0.02, d));
    };
    // ---- 5 L water ----
    if (hall.water.length) {
      const bottle = bottle5Geometry();
      const water = new THREE.MeshStandardMaterial({ color: '#cfe6f2', roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.5 });
      const label = lambert('#ffffff', { map: this.tex(waterLabelCanvas()), roughness: 0.4 });
      const cap = lambert('#1565c0', { roughness: 0.4 });
      const band = new THREE.CylinderGeometry(0.1, 0.1, 0.09, 14, 1, true);
      const capG = new THREE.CylinderGeometry(0.026, 0.026, 0.03, 10);
      for (const r of hall.water) {
        pallet3(r);
        const nx = Math.floor((r.x1 - r.x0) / 0.2);
        const nz = Math.floor((r.z1 - r.z0) / 0.2);
        for (let layer = 0; layer < 3; layer++) {
          const y0 = 0.15 + layer * 0.33;
          if (layer) b.add(box, card, at((r.x0 + r.x1) / 2, y0 - 0.004, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.008, r.z1 - r.z0));
          for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
            const x = r.x0 + 0.1 + i * 0.2 + ((r.x1 - r.x0) - nx * 0.2) / 2;
            const z = r.z0 + 0.1 + j * 0.2 + ((r.z1 - r.z0) - nz * 0.2) / 2;
            b.add(bottle, water, at(x, y0, z, 1, 1, 1, (i * 7 + j) % 3));
            b.add(band, label, at(x, y0 + 0.14, z, 1, 1, 1, (i + j * 3) * 0.9));
            b.add(capG, cap, at(x, y0 + 0.325, z));
          }
        }
      }
    }
    // ---- drinks in shrink-wrap ----
    if (hall.drinks.length) {
      const looks = [
        lambert('#ffffff', { map: this.tex(caseCanvas('#b3121f', 'Нӯшокӣ 1,5 л')), roughness: 0.3 }),
        lambert('#ffffff', { map: this.tex(caseCanvas('#e0751b', 'Шарбат 1 л')), roughness: 0.3 }),
        lambert('#ffffff', { map: this.tex(caseCanvas('#1d6f3a', 'Лимонад 1,5 л')), roughness: 0.3 }),
      ];
      const film = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.1, transparent: true, opacity: 0.16, depthWrite: false });
      hall.drinks.forEach((r, k) => {
        pallet3(r);
        const mat = looks[k % looks.length];
        const cw = 0.3;
        const cd = 0.25;
        const nx = Math.floor((r.x1 - r.x0) / cw);
        const nz = Math.floor((r.z1 - r.z0) / cd);
        for (let layer = 0; layer < 4; layer++) {
          for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
            const x = r.x0 + cw / 2 + i * cw + ((r.x1 - r.x0) - nx * cw) / 2;
            const z = r.z0 + cd / 2 + j * cd + ((r.z1 - r.z0) - nz * cd) / 2;
            b.add(box, mat, at(x, 0.15 + layer * 0.33 + 0.16, z, cw - 0.006, 0.32, cd - 0.006));
          }
        }
        b.add(box, film, at((r.x0 + r.x1) / 2, 0.15 + 0.67, (r.z0 + r.z1) / 2, r.x1 - r.x0 + 0.02, 1.34, r.z1 - r.z0 + 0.02));
      });
    }
    // ---- trolley bay: two rails and a row of nested trolleys ----
    if (hall.corral) {
      const r = hall.corral;
      const cx = (r.x0 + r.x1) / 2;
      const cz = (r.z0 + r.z1) / 2;
      const len = r.z1 - r.z0;
      for (const e of [-1, 1]) {
        b.add(box, m.steel, at(cx + e * 0.4, 0.85, cz, 0.04, 0.04, len));
        b.add(box, m.steel, at(cx + e * 0.4, 0.3, cz, 0.03, 0.03, len));
        for (const zz of [r.z0 + 0.05, r.z1 - 0.05]) b.add(box, m.steel, at(cx + e * 0.4, 0.43, zz, 0.045, 0.86, 0.045));
      }
      b.add(box, m.basket, at(cx, 0.86, r.z0 + 0.05, 0.84, 0.05, 0.05));
      const n = 5;
      const parts = this.trolley.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh);
      for (const p of parts) {
        if (p.matrixAutoUpdate) p.updateMatrix();
        const im = new THREE.InstancedMesh(p.geometry, p.material as THREE.Material, n);
        for (let i = 0; i < n; i++) {
          const o = new THREE.Object3D();
          o.position.set(cx, 0, r.z1 - 0.2 - i * 0.26);
          o.updateMatrix();
          im.setMatrixAt(i, o.matrix.clone().multiply(p.matrix));
        }
        im.frustumCulled = false;
        this.root.add(im);
      }
    }
    // ---- hanging yellow "super price" boards: shop products at their real prices ----
    if (hall.promos.length) {
      const ps = this.store.products.filter((p) => p.stock > 0);
      const sale = ps.filter((p) => p.oldPrice && p.oldPrice > p.price);
      const pick = [...sale, ...ps.filter((p) => !sale.includes(p))];
      hall.promos.forEach((s, i) => {
        const g = new THREE.Group();
        for (const side of [0, 1]) {
          const p = pick[(i * 2 + side) % Math.max(1, pick.length)];
          if (!p) continue;
          const [c, ctx] = canvas(1024, 512);
          const tx = this.tex(c);
          const draw = () => {
            const old = p.oldPrice && p.oldPrice > p.price ? money(p.oldPrice) : undefined;
            ctx.drawImage(promoCanvas(this.store.t('promo.super'), p.name, money(p.price), this.store.t('cur'), old), 0, 0);
            tx.needsUpdate = true;
          };
          draw();
          this.signs.push(draw);
          const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({ map: tx }));
          pl.position.z = side ? -0.006 : 0.006;
          pl.rotation.y = side ? Math.PI : 0;
          g.add(pl);
        }
        const y = 3.1;
        g.position.set(s.x, y, s.z);
        this.root.add(g);
        for (const e of [-0.6, 0.6]) b.add(box, m.steel, at(s.x + e, (y + 0.375 + H) / 2, s.z, 0.008, H - y - 0.375, 0.008));
      });
    }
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
      const cat = this.store.catById.get(p.categoryId) ?? slots[0].face.cat;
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
      // shelf fillers are scenery: no price tag, cannot be taken
      if (pid < 0) {
        mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
        continue;
      }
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
      case 'spray':
      case 'jug':
      case 'flask':
        return houseGeometry(shape, w, h, d);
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
      for (let layer = 0; layer < 3; layer++) {
        for (let i = 0; i < cols - layer; i++) {
          for (let j = 0; j < rows - layer; j++) {
            const u = s.u - s.w / 2 + 0.06 + w * 1.02 * (scale > 1.5 ? 1.2 : 1) * (i + 0.5 + layer * 0.5);
            const zz = -0.06 - w * 1.02 * (j + 0.5 + layer * 0.5);
            const y = 0.75 + layer * r * 1.3 + (j / rows) * 0.08;
            const tilt = skinOf(p) === 'banana' ? 0.12 : 0.6;
            tmpQ.setFromEuler(new THREE.Euler(rnd() * tilt, rnd() * Math.PI * 2, rnd() * tilt));
            const k = 0.9 + rnd() * 0.2;
            tmpS.set(scale > 1.5 ? scale * 0.7 * k : k * Math.min(scale, 1.3), k * (scale > 1.5 ? 0.62 : 1), k * (scale > 1.5 ? 0.62 : 1));
            tmpP.set(u, y, zz);
            out.push(F.clone().multiply(tmpM.compose(tmpP, tmpQ, tmpS)));
            colors.push(base.clone().offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.1));
            slots.push(s);
            prio.push((2 - layer) * 10000 + j * 100 + Math.abs(i - (cols - layer - 1) / 2) * 2);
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
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    g.add(plate, this.cartLoad);
    this.hands = this.buildHands();
    g.add(this.hands);
    return g;
  }

  // The shopper's own arms and hands gripping the handle (trolley space: the eye is at z = +0.7).
  // An overhand grip: the back of the hand on top, three-jointed fingers wrapping over the far
  // side of the bar, the thumb under it from the near side; winter coat sleeves with folds.
  private buildHands(): THREE.Group {
    const g = new THREE.Group();
    const b = new Batch();
    const skin = skinMat('#b4805f');
    const nail = lambert('#d9a99a', { roughness: 0.3 });
    const coat = clothMat('#46506a', 'wool', 0.9, 4);
    const rib = clothMat('#2a3142', 'knit', 0.95, 6);
    const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    // a capsule from A to C
    const seg = (A: THREE.Vector3, C: THREE.Vector3, r: number, mat: THREE.Material) => {
      const dir = C.clone().sub(A);
      const len = dir.length();
      q.setFromUnitVectors(UP, dir.normalize());
      b.add(new THREE.CapsuleGeometry(r, Math.max(0.001, len), 6, 14), mat, new THREE.Matrix4().compose(A.clone().add(C).multiplyScalar(0.5), q, one));
    };
    // a sleeve: a tapered tube from A to C with soft, irregular folds
    let fold = 7;
    const sleeve = (A: THREE.Vector3, C: THREE.Vector3, r0: number, r1: number) => {
      const dir = C.clone().sub(A);
      const len = dir.length();
      const geo = new THREE.CylinderGeometry(r1, r0, len, 28, 24, true);
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const ph = fold++;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const t = y / len + 0.5;
        const ang = Math.atan2(z, x);
        const w = 1 + 0.07 * Math.sin(t * 19 + ph + Math.sin(ang * 2 + ph) * 1.4) * Math.sin(t * Math.PI) + 0.03 * Math.sin(ang * 3 + t * 7);
        pos.setXYZ(i, x * w, y, z * w);
      }
      geo.computeVertexNormals();
      q.setFromUnitVectors(UP, dir.normalize());
      b.add(geo, coat, new THREE.Matrix4().compose(A.clone().add(C).multiplyScalar(0.5), q, one));
    };
    const BY = 1.03; // the handle's axis
    const BZ = 0.08;
    // a point around the bar: angle 0 on top, growing over the far side and under
    const around = (x: number, th: number, r: number) => v3(x, BY + Math.cos(th) * r, BZ - Math.sin(th) * r);
    for (const sd of [-1, 1]) {
      const hx = sd * 0.19;
      const wrist = v3(hx + sd * 0.008, 1.07, 0.175);
      const elbow = v3(sd * 0.3, 1.16, 0.5);
      const shoulder = v3(sd * 0.25, 1.36, 0.7);
      sleeve(shoulder, elbow, 0.056, 0.052);
      b.add(new THREE.SphereGeometry(0.054, 20, 14), coat, new THREE.Matrix4().makeTranslation(elbow.x, elbow.y, elbow.z));
      const cuffAt = wrist.clone().lerp(elbow, 0.12);
      sleeve(elbow, cuffAt, 0.053, 0.048);
      // knitted cuff and the bare wrist inside it
      const cuffEnd = wrist.clone().lerp(elbow, 0.035);
      const cdir = cuffAt.clone().sub(cuffEnd);
      q.setFromUnitVectors(UP, cdir.clone().normalize());
      b.add(new THREE.CylinderGeometry(0.044, 0.047, cdir.length(), 24), rib, new THREE.Matrix4().compose(cuffAt.clone().add(cuffEnd).multiplyScalar(0.5), q, one));
      seg(wrist.clone().lerp(elbow, 0.08), wrist, 0.03, skin);
      // the back of the hand: from the wrist to the knuckles, a broad, slightly domed plate
      const knuckles = [0, 1, 2, 3].map((k) => {
        const fx = hx - sd * (1.5 - k) * 0.0215; // the index finger toward the middle of the bar
        const back = [0.004, 0, 0.003, 0.01][k];
        return { fx, K: around(fx, -0.3 - back * 8, 0.036 + back) };
      });
      const mid = wrist.clone().lerp(around(hx, -0.3, 0.036), 0.5);
      const dir = around(hx, -0.3, 0.036).sub(wrist);
      const palmQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir.clone().normalize());
      b.add(new THREE.SphereGeometry(1, 28, 18), skin, new THREE.Matrix4().compose(mid.clone().add(v3(0, -0.004, 0)), palmQ, v3(0.042, 0.015, dir.length() * 0.6)));
      // the ball of the thumb under the palm, on the side toward the middle
      b.add(new THREE.SphereGeometry(1, 20, 14), skin, new THREE.Matrix4().compose(wrist.clone().lerp(around(hx, -0.3, 0.036), 0.35).add(v3(-sd * 0.026, -0.016, 0)), palmQ, v3(0.019, 0.017, 0.033)));
      knuckles.forEach(({ fx, K }, k) => {
        const s = [0.95, 1, 0.96, 0.8][k];
        const r = [0.0098, 0.0103, 0.0096, 0.0085][k];
        b.add(new THREE.SphereGeometry(r * 1.0, 14, 10), skin, new THREE.Matrix4().makeTranslation(K.x, K.y, K.z));
        // three joints curling around the bar
        const j1 = around(fx, 0.75 * s + 0.1, 0.03);
        const j2 = around(fx, 1.75 * s + 0.15, 0.029);
        const tip = around(fx, 2.35 * s + 0.2, 0.028);
        seg(K, j1, r, skin);
        seg(j1, j2, r * 0.93, skin);
        seg(j2, tip, r * 0.85, skin);
        // the nail on the last joint, facing away from the bar
        const nm = j2.clone().lerp(tip, 0.6);
        const out = nm.clone().sub(v3(fx, BY, BZ)).normalize();
        const along = tip.clone().sub(j2).normalize();
        const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(along, out), out, along).setPosition(nm.clone().addScaledVector(out, r * 0.62));
        b.add(new THREE.SphereGeometry(1, 10, 8), nail, m.multiply(new THREE.Matrix4().makeScale(r * 0.72, r * 0.25, r * 0.95)));
      });
      // the thumb: from the heel of the hand down and under the bar, toward the middle
      const t0 = wrist.clone().add(v3(-sd * 0.03, -0.022, -0.022));
      const t1 = v3(hx - sd * 0.044, 1.012, 0.112);
      const t2 = v3(hx - sd * 0.048, 0.999, 0.097);
      const t3 = v3(hx - sd * 0.046, 0.996, 0.08);
      seg(t0, t1, 0.0125, skin);
      seg(t1, t2, 0.0112, skin);
      seg(t2, t3, 0.0102, skin);
    }
    b.build(g);
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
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

  private moveTrolley(eye: { x: number; z: number; yaw: number; cartYaw?: number }) {
    if (this.hands) this.hands.visible = this.carrying;
    if (!this.carrying) {
      this.trolley.position.set(this.parked.x, 0, this.parked.z);
      this.trolley.rotation.y = this.parked.yaw;
      return;
    }
    // the trolley keeps its own heading (Player.cartYaw): looking around leaves it be
    this.cartYaw = eye.cartYaw ?? eye.yaw;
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
  update(dt: number, eye: { x: number; z: number; yaw: number; pitch: number; bob: number; cartYaw?: number }) {
    this.camera.position.set(eye.x, EYE + eye.bob, eye.z);
    this.camera.rotation.set(eye.pitch, eye.yaw, 0);
    this.camera.updateMatrixWorld();
    this.moveTrolley(eye);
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
    if (this.hq) {
      if (this.time > 2) this.watchSpeed(dt); // the first seconds compile shaders: not counted
      this.frameNo = (this.frameNo + 1) % 2;
      this.renderer.shadowMap.autoUpdate = false;
      if (this.frameNo === 0) this.renderer.shadowMap.needsUpdate = true;
      const c = this.film();
      if (this.grain) this.grain.uniforms.t.value = this.time % 10;
      c.render(dt);
    } else this.renderer.render(this.scene, this.camera);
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
  if (has('limon', 'lemon', 'лимон', 'лимӯ', 'афлесун', 'apelsin', 'orange', 'апельс', 'mandarin', 'мандарин')) return 'pored';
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

// The long printed wall of fresh goods on the back of the last gondola.
function muralCanvas(len: number): HTMLCanvasElement {
  const [c, g] = canvas(4096, 256);
  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#2f7d3a');
  bg.addColorStop(1, '#174d24');
  g.fillStyle = bg;
  g.fillRect(0, 0, 4096, 256);
  const fruits = ['#c62a2f', '#f08a1c', '#f4d63a', '#8fbf3a', '#6d2f6d', '#e8772a', '#a3192a', '#e3c360'];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const words = ['Мева ва сабзавоти тоза', 'Ҳар рӯз аз боғ', 'Paykar.tj'];
  const panels = Math.max(3, Math.round(len / 6));
  const pw = 4096 / panels;
  for (let k = 0; k < panels; k++) {
    const x0 = k * pw;
    // a heap of fruit on the left of each panel
    for (let i = 0; i < 26; i++) {
      const fx = x0 + 40 + rnd() * pw * 0.38;
      const fy = 150 + rnd() * 90;
      const r = 18 + rnd() * 16;
      const col = fruits[Math.floor(rnd() * fruits.length)];
      const rg = g.createRadialGradient(fx - r * 0.35, fy - r * 0.35, r * 0.1, fx, fy, r);
      rg.addColorStop(0, '#ffffffaa');
      rg.addColorStop(0.25, col);
      rg.addColorStop(1, '#00000088');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(fx, fy, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = col;
      g.globalAlpha = 0.85;
      g.beginPath();
      g.arc(fx, fy, r * 0.8, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = 'italic 900 58px Rubik, "Segoe UI", sans-serif';
    g.fillText(words[k % 2], x0 + pw * 0.45, 110, pw * 0.52);
    g.font = '700 34px Rubik, "Segoe UI", sans-serif';
    g.fillStyle = '#ffd34d';
    g.fillText(words[2], x0 + pw * 0.45, 178, pw * 0.5);
  }
  return c;
}
