// The winter street outside the front windows: snow, a road with moving cars,
// street lamps, fir trees and houses across the road, and falling snow.
import * as THREE from 'three';
import type { Layout } from './layout';
import { canvas } from './textures';
import { at, Batch, lambert } from './util';

export interface Outside {
  group: THREE.Group;
  update(time: number, dt: number): void;
}

interface Car {
  obj: THREE.Group;
  dir: 1 | -1;
  speed: number;
}

const CAR_COLORS = ['#c8102e', '#f4f4f2', '#1f3f7a', '#2b2b30', '#b9bcc2', '#0f6b4f', '#e2a51b', '#7a1530'];

export function buildOutside(l: Layout, tex: (c: HTMLCanvasElement) => THREE.Texture): Outside {
  const group = new THREE.Group();
  const b = new Batch();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const x0 = -40;
  const x1 = l.W + 40;
  const span = x1 - x0;
  const cx = (x0 + x1) / 2;

  // sky: a big gradient backdrop, untouched by the indoor haze
  const [sc, s] = canvas(16, 256);
  const g = s.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#5d7fa6');
  g.addColorStop(0.6, '#b8c9da');
  g.addColorStop(1, '#e8eef4');
  s.fillStyle = g;
  s.fillRect(0, 0, 16, 256);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(span + 60, 40), new THREE.MeshBasicMaterial({ map: tex(sc), fog: false }));
  sky.position.set(cx, 14, 46);
  sky.rotation.y = Math.PI;
  group.add(sky);

  // snowy ground, pavement, road
  const snowT = tex(groundCanvas('snow'));
  snowT.wrapS = snowT.wrapT = THREE.RepeatWrapping;
  snowT.repeat.set(span / 6, 8);
  const snow = lambert('#cfd5de', { map: snowT, roughness: 0.9 });
  const paveT = tex(groundCanvas('pave'));
  paveT.wrapS = paveT.wrapT = THREE.RepeatWrapping;
  paveT.repeat.set(span / 2.4, 2.3);
  const pavement = lambert('#a9adb4', { map: paveT, roughness: 0.75 });
  const roadT = tex(groundCanvas('road'));
  roadT.wrapS = roadT.wrapT = THREE.RepeatWrapping;
  roadT.repeat.set(span / 9.6, 1);
  const asphalt = lambert('#c4c6ca', { map: roadT, roughness: 0.4, metalness: 0.05 });
  const kerb = lambert('#d7dade');
  const line = new THREE.MeshBasicMaterial({ color: '#f2f2ee' });
  b.add(box, snow, at(cx, -0.03, 24, span, 0.04, 48));
  b.add(box, pavement, at(cx, -0.005, 3.2, span, 0.02, 5.6));
  b.add(box, kerb, at(cx, 0.06, 6.1, span, 0.14, 0.25));
  b.add(box, asphalt, at(cx, 0, 11, span, 0.02, 9.6));
  b.add(box, kerb, at(cx, 0.06, 15.9, span, 0.14, 0.25));
  b.add(box, snow, at(cx, 0.08, 6.5, span, 0.12, 0.6)); // ploughed snow banks
  b.add(box, snow, at(cx, 0.08, 15.5, span, 0.12, 0.6));
  for (let x = x0; x < x1; x += 6) b.add(box, line, at(x, 0.015, 11, 3, 0.01, 0.14));
  // a little snow lying on the pavement edges
  for (let x = x0; x < x1; x += 2.3) b.add(box, snow, at(x + Math.sin(x) * 0.5, 0.02, 1.0 + Math.abs(Math.cos(x * 1.7)) * 0.6, 1.6, 0.04, 0.5));

  // street lamps along the kerb, warm light
  const pole = lambert('#2a2c31', { roughness: 0.4, metalness: 0.6 });
  const bulb = new THREE.MeshBasicMaterial({ color: '#ffe2a8' });
  for (let x = x0 + 4; x < x1; x += 12) {
    b.add(box, pole, at(x, 2.6, 6.6, 0.14, 5.2, 0.14));
    b.add(box, pole, at(x, 5.15, 7.3, 0.1, 0.1, 1.5));
    b.add(box, bulb, at(x, 5.05, 7.9, 0.5, 0.08, 0.26));
    b.add(box, snow, at(x, 5.22, 7.3, 0.14, 0.04, 1.5));
  }

  // fir trees with snow
  const fir = lambert('#1f4d33', { roughness: 0.85 });
  const trunk = lambert('#4a3020');
  const cone = new THREE.ConeGeometry(1, 1, 9);
  const firAt = (x: number, z: number, k: number) => {
    b.add(box, trunk, at(x, 0.3 * k, z, 0.25 * k, 0.6 * k, 0.25 * k));
    for (let i = 0; i < 3; i++) {
      const y = (0.9 + i * 0.85) * k;
      const r = (1.25 - i * 0.33) * k;
      b.add(cone, fir, at(x, y, z, r, 1.2 * k, r));
      b.add(cone, snow, at(x, y + 0.42 * k, z, r * 0.62, 0.45 * k, r * 0.62));
    }
  };
  for (let x = x0 + 9; x < x1; x += 12) firAt(x, 18.6 + (Math.abs(Math.sin(x)) * 2), 1 + Math.abs(Math.cos(x)) * 0.5);
  firAt(-3, 3.6, 1.1);
  firAt(l.W + 3, 3.6, 1.2);

  // houses across the road, with lit windows
  const [wc, w] = canvas(256, 256);
  w.fillStyle = '#d9cbb7';
  w.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const lit = (i * 7 + j * 3) % 5 < 2;
      w.fillStyle = lit ? '#ffd98a' : '#5b6d80';
      w.fillRect(18 + i * 60, 22 + j * 60, 36, 40);
      w.fillStyle = '#f4f4f2';
      w.fillRect(14 + i * 60, 62 + j * 60, 44, 5);
    }
  }
  const facadeT = tex(wc);
  facadeT.wrapS = facadeT.wrapT = THREE.RepeatWrapping;
  let hx = x0 + 2;
  let k = 0;
  while (hx < x1 - 6) {
    const hw = 9 + ((k * 5) % 6);
    const hh = 9 + ((k * 7) % 4) * 3;
    const t = facadeT.clone();
    t.repeat.set(hw / 5, hh / 5);
    t.needsUpdate = true;
    const tone = ['#ffffff', '#f1dfd0', '#e4ecf2', '#f4e9c8'][k % 4];
    const house = new THREE.Mesh(box, lambert(tone, { map: t, roughness: 0.85 }));
    house.position.set(hx + hw / 2, hh / 2, 25 + (k % 3));
    house.scale.set(hw, hh, 6);
    group.add(house);
    b.add(box, snow, at(hx + hw / 2, hh + 0.08, 25 + (k % 3), hw + 0.3, 0.16, 6.3));
    hx += hw + 1.5;
    k++;
  }

  b.build(group);

  // cars on two lanes: sedans and crossovers with real body lines
  const cars: Car[] = [];
  const glass = lambert('#141c24', { roughness: 0.05, metalness: 0.6 });
  const tyre = lambert('#141416', { roughness: 0.9 });
  const rim = lambert('#c9ccd2', { metalness: 0.8, roughness: 0.25 });
  const chrome = lambert('#d9dce0', { metalness: 0.9, roughness: 0.15 });
  const head = new THREE.MeshBasicMaterial({ color: '#fff8e0' });
  const tail = new THREE.MeshBasicMaterial({ color: '#ff2020' });
  const plate = lambert('#f4f4f2');
  const wheel = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 22).rotateX(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.21, 0.21, 0.235, 10).rotateX(Math.PI / 2);
  const shape = (pts: [number, number][]) => {
    const sh = new THREE.Shape();
    sh.moveTo(...pts[0]);
    for (const p of pts.slice(1)) sh.lineTo(...p);
    return sh;
  };
  const extrude = (pts: [number, number][], depth: number, bevel: number) => {
    const g = new THREE.ExtrudeGeometry(shape(pts), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, steps: 1 });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  // side profiles (x along the car, y up): lower body up to the belt line, then the glasshouse
  const bodyGeo = [
    extrude([[-2.15, 0.3], [2.1, 0.3], [2.25, 0.42], [2.25, 0.66], [2.12, 0.8], [0.9, 0.9], [-1.8, 0.93], [-2.2, 0.9], [-2.25, 0.6]], 1.62, 0.05),
    extrude([[-2.1, 0.32], [2.05, 0.32], [2.2, 0.45], [2.2, 0.8], [2.05, 0.98], [0.9, 1.06], [-1.9, 1.08], [-2.15, 1.0], [-2.2, 0.62]], 1.7, 0.05),
  ];
  const cabinGeo = [
    extrude([[0.88, 0.9], [0.3, 1.36], [-0.95, 1.38], [-1.72, 0.95]], 1.5, 0.04),
    extrude([[0.85, 1.04], [0.35, 1.58], [-1.85, 1.6], [-1.95, 1.08]], 1.56, 0.04),
  ];
  const roofGeo = [
    extrude([[0.34, 1.33], [0.3, 1.38], [-0.95, 1.4], [-1.0, 1.35]], 1.4, 0.03),
    extrude([[0.38, 1.55], [0.35, 1.6], [-1.85, 1.62], [-1.86, 1.57]], 1.46, 0.03),
  ];
  for (let i = 0; i < 14; i++) {
    const car = new THREE.Group();
    const suv = i % 3 === 2 ? 1 : 0;
    const paint = lambert(CAR_COLORS[i % CAR_COLORS.length], { roughness: 0.18, metalness: 0.6 });
    const m = (geo: THREE.BufferGeometry, mt: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
      const o = new THREE.Mesh(geo, mt);
      o.position.set(x, y, z);
      o.scale.set(sx, sy, sz);
      car.add(o);
      return o;
    };
    m(bodyGeo[suv], paint);
    m(cabinGeo[suv], glass);
    m(roofGeo[suv], paint);
    // snow on the roof
    m(box, snow, -0.35, suv ? 1.66 : 1.44, 0, suv ? 2.0 : 1.2, 0.05, 1.3);
    const wy = 0.34;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        m(wheel, tyre, sx * 1.35, wy, sz * 0.8);
        m(hub, rim, sx * 1.35, wy, sz * 0.8);
      }
      // lamps, a chrome grille and number plates
      m(box, head, 2.24 + suv * -0.04, suv ? 0.78 : 0.68, sx * 0.6, 0.04, 0.1, 0.34);
      m(box, tail, -2.24, suv ? 0.82 : 0.75, sx * 0.62, 0.04, 0.1, 0.3);
      m(box, chrome, 0.9 - 0.02, suv ? 0.98 : 0.86, sx * 0.84, 0.15, 0.04, 0.04); // mirrors
    }
    m(box, chrome, 2.27, suv ? 0.62 : 0.52, 0, 0.02, 0.14, 0.7);
    m(box, plate, 2.29, 0.42, 0, 0.01, 0.11, 0.5);
    m(box, plate, -2.29, 0.5, 0, 0.01, 0.11, 0.5);
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    car.position.set(x0 + ((i * 41) % span), 0, dir === 1 ? 9 : 13.2);
    car.rotation.y = dir === 1 ? 0 : Math.PI;
    group.add(car);
    cars.push({ obj: car, dir, speed: 6 + ((i * 13) % 7) });
  }

  // falling snow
  const N = 2600;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = x0 + Math.random() * span;
    pos[i * 3 + 1] = Math.random() * 14;
    pos[i * 3 + 2] = 0.6 + Math.random() * 30;
    vel[i] = 0.6 + Math.random() * 0.8;
  }
  const flakesGeo = new THREE.BufferGeometry();
  flakesGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const [fc, f] = canvas(32, 32);
  const fg = f.createRadialGradient(16, 16, 0, 16, 16, 16);
  fg.addColorStop(0, 'rgba(255,255,255,1)');
  fg.addColorStop(1, 'rgba(255,255,255,0)');
  f.fillStyle = fg;
  f.fillRect(0, 0, 32, 32);
  const flakes = new THREE.Points(
    flakesGeo,
    new THREE.PointsMaterial({ size: 0.09, map: tex(fc), transparent: true, depthWrite: false, fog: false }),
  );
  flakes.frustumCulled = false;
  group.add(flakes);

  return {
    group,
    update(time, dt) {
      for (const c of cars) {
        c.obj.position.x += c.dir * c.speed * dt;
        if (c.dir === 1 && c.obj.position.x > x1) c.obj.position.x = x0;
        if (c.dir === -1 && c.obj.position.x < x0) c.obj.position.x = x1;
      }
      for (let i = 0; i < N; i++) {
        const j = i * 3;
        pos[j + 1] -= vel[i] * dt;
        pos[j] += Math.sin(time * 0.8 + i) * 0.25 * dt;
        if (pos[j + 1] < 0) pos[j + 1] = 14;
      }
      flakesGeo.attributes.position.needsUpdate = true;
    },
  };
}

// Ground textures: snow with soft drifts and sparkle, paving slabs with slush,
// wet asphalt with darker tyre tracks.
function groundCanvas(kind: 'snow' | 'pave' | 'road'): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 256);
  let seed = kind.length * 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (kind === 'snow') {
    ctx.fillStyle = '#f2f5fa';
    ctx.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 40; k++) {
      const x = rnd() * 256, y = rnd() * 256, r = 20 + rnd() * 50;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(190,205,225,.35)');
      g.addColorStop(1, 'rgba(190,205,225,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let k = 0; k < 500; k++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.9)' : 'rgba(170,185,205,.35)';
      ctx.fillRect(rnd() * 256, rnd() * 256, 1, 1);
    }
  } else if (kind === 'pave') {
    ctx.fillStyle = '#8d9096';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const v = 140 + rnd() * 25;
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
        ctx.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
      }
    }
    for (let k = 0; k < 30; k++) {
      const x = rnd() * 256, y = rnd() * 256, r = 10 + rnd() * 30;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(240,244,250,.75)');
      g.addColorStop(1, 'rgba(240,244,250,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  } else {
    ctx.fillStyle = '#36383d';
    ctx.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 6000; k++) {
      const v = 40 + rnd() * 40;
      ctx.fillStyle = `rgb(${v},${v},${v + 3})`;
      ctx.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5);
    }
    // wet tyre tracks in each lane (v runs across the road)
    for (const y of [40, 76, 170, 206]) {
      const g = ctx.createLinearGradient(0, y - 10, 0, y + 10);
      g.addColorStop(0, 'rgba(10,10,14,0)');
      g.addColorStop(0.5, 'rgba(10,10,14,.45)');
      g.addColorStop(1, 'rgba(10,10,14,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 10, 256, 20);
    }
    // slush along both edges
    for (const [y0, y1] of [[0, 14], [242, 256]]) {
      for (let k = 0; k < 200; k++) {
        ctx.fillStyle = 'rgba(230,235,242,.5)';
        ctx.fillRect(rnd() * 256, y0 + rnd() * (y1 - y0), 3, 2);
      }
    }
  }
  return c;
}
