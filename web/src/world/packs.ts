import * as THREE from 'three';

// Household packaging: trigger sprays, canisters with a handle, soft flasks with a flip cap.
// The body keeps the box face groups [px, nx, py, ny, pz, nz] so the label lands on the front
// and back; caps, triggers and handles join group 2 (the plain side colour).

function body(w: number, h: number, d: number, shoulder: number, waist: number) {
  const g = new THREE.BoxGeometry(w, h, d, 1, 8, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h + 0.5;
    let s = 1;
    if (t > 0.78) s -= shoulder * ((t - 0.78) / 0.22) ** 2;
    if (t < 0.12) s -= 0.06 * ((0.12 - t) / 0.12);
    s -= waist * Math.sin(Math.PI * t) * (t > 0.3 && t < 0.7 ? 1 : 0.4);
    p.setX(i, p.getX(i) * s);
    p.setZ(i, p.getZ(i) * (s * 0.5 + 0.5));
  }
  g.translate(0, h / 2, 0);
  g.computeVertexNormals();
  return g;
}

function merge(main: THREE.BufferGeometry, parts: THREE.BufferGeometry[]) {
  const all = [main, ...parts].map((g) => (g.index ? g.toNonIndexed() : g));
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  for (const g of all) {
    pos.push(...Array.from(g.attributes.position.array as ArrayLike<number>));
    nor.push(...Array.from(g.attributes.normal.array as ArrayLike<number>));
    uv.push(...Array.from(g.attributes.uv.array as ArrayLike<number>));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // the main body's groups survive the de-indexing in the same order (6 faces × 6 verts × segments)
  const m = all[0];
  for (const gr of main.groups) out.addGroup(gr.start, gr.count, gr.materialIndex ?? 0);
  const rest = m.attributes.position.count;
  out.addGroup(rest, pos.length / 3 - rest, 2);
  return out;
}

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) => {
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};

export function houseGeometry(shape: 'spray' | 'jug' | 'flask', w: number, h: number, d: number) {
  if (shape === 'spray') {
    const bh = h * 0.66;
    const b = body(w * 0.92, bh, d, 0.45, 0.07);
    return merge(b, [
      at(new THREE.CylinderGeometry(w * 0.13, w * 0.17, h * 0.07, 12), 0, bh + h * 0.035, 0),
      at(new THREE.BoxGeometry(w * 0.34, h * 0.13, d * 0.62), 0, bh + h * 0.13, 0),
      at(new THREE.BoxGeometry(w * 0.26, h * 0.07, d * 0.85), 0, bh + h * 0.2, d * 0.2),
      at(new THREE.CylinderGeometry(w * 0.06, w * 0.06, d * 0.3, 8), 0, bh + h * 0.2, d * 0.72, Math.PI / 2),
      at(new THREE.BoxGeometry(w * 0.12, h * 0.15, d * 0.16), 0, bh + h * 0.05, d * 0.5, 0.35),
    ]);
  }
  if (shape === 'jug') {
    const bh = h * 0.86;
    const b = body(w, bh, d, 0.18, 0.02);
    const hx = w * 0.22;
    return merge(b, [
      at(new THREE.CylinderGeometry(w * 0.11, w * 0.11, h * 0.09, 14), -w * 0.26, bh + h * 0.03, 0),
      at(new THREE.BoxGeometry(w * 0.07, h * 0.16, d * 0.32), hx - w * 0.16, bh + h * 0.02, 0),
      at(new THREE.BoxGeometry(w * 0.07, h * 0.16, d * 0.32), hx + w * 0.16, bh - h * 0.02, 0),
      at(new THREE.BoxGeometry(w * 0.4, h * 0.05, d * 0.36), hx, bh + h * 0.1, 0),
    ]);
  }
  const bh = h * 0.84;
  const b = body(w, bh, d, 0.55, 0.05);
  return merge(b, [
    at(new THREE.CylinderGeometry(w * 0.2, w * 0.22, h * 0.1, 14), 0, bh + h * 0.03, 0),
    at(new THREE.BoxGeometry(w * 0.3, h * 0.05, d * 0.5), 0, bh + h * 0.1, 0),
  ]);
}
