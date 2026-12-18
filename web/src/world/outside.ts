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
  const snow = lambert('#f3f6fa', { roughness: 0.9 });
  const pavement = lambert('#9ea3aa', { roughness: 0.8 });
  const asphalt = lambert('#3a3c41', { roughness: 0.55 });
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

  // cars on two lanes
  const cars: Car[] = [];
  const glass = lambert('#1a2430', { roughness: 0.1, metalness: 0.5 });
  const tyre = lambert('#141416', { roughness: 0.9 });
  const rim = lambert('#c9ccd2', { metalness: 0.7, roughness: 0.3 });
  const head = new THREE.MeshBasicMaterial({ color: '#fff8e0' });
  const tail = new THREE.MeshBasicMaterial({ color: '#ff2a2a' });
  const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18).rotateX(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.2, 0.2, 0.26, 12).rotateX(Math.PI / 2);
  const mk = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  };
  for (let i = 0; i < 10; i++) {
    const car = new THREE.Group();
    const paint = lambert(CAR_COLORS[i % CAR_COLORS.length], { roughness: 0.25, metalness: 0.55 });
    const van = i % 5 === 3;
    const len = van ? 4.8 : 4.2;
    car.add(mk(box, paint, 0, 0.62, 0, len, 0.62, 1.8));
    car.add(mk(box, paint, van ? 0.2 : -0.15, van ? 1.35 : 1.18, 0, van ? 3.8 : 2.3, van ? 0.9 : 0.55, 1.62));
    // windows: a dark band round the cabin
    car.add(mk(box, glass, van ? 0.2 : -0.15, van ? 1.45 : 1.2, 0, van ? 3.82 : 2.32, van ? 0.42 : 0.4, 1.64));
    car.add(mk(box, snow, van ? 0.2 : -0.15, van ? 1.82 : 1.47, 0, van ? 3.6 : 2.1, 0.05, 1.5));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        car.add(mk(wheel, tyre, sx * (len / 2 - 0.8), 0.34, sz * 0.82));
        car.add(mk(hub, rim, sx * (len / 2 - 0.8), 0.34, sz * 0.82));
      }
      car.add(mk(box, head, len / 2 + 0.005, 0.72, sx * 0.62, 0.02, 0.14, 0.3));
      car.add(mk(box, tail, -len / 2 - 0.005, 0.74, sx * 0.66, 0.02, 0.12, 0.26));
    }
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    car.position.set(x0 + ((i * 37) % span), 0, dir === 1 ? 9 : 13.2);
    car.rotation.y = dir === 1 ? 0 : Math.PI;
    group.add(car);
    cars.push({ obj: car, dir, speed: 7 + ((i * 13) % 6) });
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
