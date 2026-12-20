// Top-down plan of the store: north (back wall) up, entrance at the bottom.
import type { Store } from '../store';
import type { Layout } from './layout';

export function toMap(l: Layout, s: number, x: number, z: number) {
  return { x: x * s, y: (l.D + z) * s };
}

function faceRect(f: Layout['faces'][number]) {
  const nx = Math.round(Math.sin(f.rot));
  const nz = Math.round(Math.cos(f.rot));
  // the body lies behind the front edge, along −normal
  if (nx) {
    const x0 = nx > 0 ? f.x - f.depth : f.x;
    return { x0, x1: x0 + f.depth, z0: f.z - f.length / 2, z1: f.z + f.length / 2 };
  }
  const z0 = nz > 0 ? f.z - f.depth : f.z;
  return { x0: f.x - f.length / 2, x1: f.x + f.length / 2, z0, z1: z0 + f.depth };
}

export function renderPlan(l: Layout, store: Store, s: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(l.W * s);
  c.height = Math.ceil(l.D * s);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4eef6';
  ctx.fillRect(0, 0, c.width, c.height);
  // grey bodies for every solid, then department colour on top of the faces
  ctx.fillStyle = '#d6cfe3';
  for (const r of l.solids) {
    const a = toMap(l, s, r.x0, r.z0);
    const b = toMap(l, s, r.x1, r.z1);
    ctx.fillRect(a.x, b.y, b.x - a.x, a.y - b.y);
  }
  for (const f of l.faces) {
    const r = faceRect(f);
    const a = toMap(l, s, r.x0, r.z0);
    const b = toMap(l, s, r.x1, r.z1);
    ctx.fillStyle = store.colorOf.get(f.cat.id) ?? '#888';
    ctx.fillRect(a.x, b.y, b.x - a.x, a.y - b.y);
  }
  // tills
  ctx.fillStyle = '#17163f';
  for (const t of l.tills) {
    const a = toMap(l, s, t.x - 0.35, t.z1);
    ctx.fillRect(a.x, a.y, 0.7 * s, (t.z0 - t.z1) * s);
  }
  // door
  const d0 = toMap(l, s, l.door.x0, 0);
  ctx.fillStyle = '#0a8a59';
  ctx.fillRect(d0.x, c.height - Math.max(3, s * 0.3), (l.door.x1 - l.door.x0) * s, Math.max(3, s * 0.3));
  return c;
}

export function drawRoute(ctx: CanvasRenderingContext2D, l: Layout, s: number, pts: { x: number; z: number }[], width: number) {
  if (pts.length < 2) return;
  ctx.strokeStyle = '#c8126a';
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([width * 1.6, width * 1.2]);
  ctx.beginPath();
  pts.forEach((p, i) => {
    const m = toMap(l, s, p.x, p.z);
    if (i) ctx.lineTo(m.x, m.y);
    else ctx.moveTo(m.x, m.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  const e = toMap(l, s, pts[pts.length - 1].x, pts[pts.length - 1].z);
  ctx.fillStyle = '#c8126a';
  ctx.beginPath();
  ctx.arc(e.x, e.y, width * 1.6, 0, Math.PI * 2);
  ctx.fill();
}

// The "you" arrow; in map space forward is (−sin yaw, −cos yaw).
export function drawYou(ctx: CanvasRenderingContext2D, x: number, y: number, yaw: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-yaw);
  ctx.fillStyle = 'rgba(200,18,106,.2)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, size * 3, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#17163f';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = size * 0.35;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.75, size * 0.8);
  ctx.lineTo(0, size * 0.35);
  ctx.lineTo(-size * 0.75, size * 0.8);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

export { faceRect };
