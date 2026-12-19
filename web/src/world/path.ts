// A* on a grid over the floor, then string-pulling so the route is a few straight legs.
import type { Rect } from './layout';

export class PathGrid {
  readonly cell = 0.25;
  readonly cols: number;
  readonly rows: number;
  private blocked: Uint8Array;

  constructor(
    W: number,
    D: number,
    solids: Rect[],
    pad = 0.42,
  ) {
    this.cols = Math.ceil(W / this.cell);
    this.rows = Math.ceil(D / this.cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = (c + 0.5) * this.cell;
        const z = -(r + 0.5) * this.cell;
        const hit =
          x < pad || x > W - pad || z > -pad || z < -D + pad ||
          solids.some((s) => x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad);
        if (hit) this.blocked[r * this.cols + c] = 1;
      }
    }
  }

  private idx(x: number, z: number) {
    const c = Math.min(this.cols - 1, Math.max(0, Math.floor(x / this.cell)));
    const r = Math.min(this.rows - 1, Math.max(0, Math.floor(-z / this.cell)));
    return r * this.cols + c;
  }
  private free(i: number) {
    return !this.blocked[i];
  }
  private pos(i: number) {
    return { x: ((i % this.cols) + 0.5) * this.cell, z: -(Math.floor(i / this.cols) + 0.5) * this.cell };
  }

  // nearest open cell (spiral search)
  private open(i: number): number {
    if (this.free(i)) return i;
    const c0 = i % this.cols;
    const r0 = Math.floor(i / this.cols);
    for (let d = 1; d < 40; d++) {
      for (let dr = -d; dr <= d; dr++) {
        for (let dc = -d; dc <= d; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== d) continue;
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || c < 0 || r >= this.rows || c >= this.cols) continue;
          const j = r * this.cols + c;
          if (this.free(j)) return j;
        }
      }
    }
    return i;
  }

  // Is the straight line between two points clear?
  sees(a: { x: number; z: number }, b: { x: number; z: number }) {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(dist / (this.cell * 0.5));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (!this.free(this.idx(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t))) return false;
    }
    return true;
  }

  find(from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number }[] {
    const start = this.open(this.idx(from.x, from.z));
    const goal = this.open(this.idx(to.x, to.z));
    const n = this.cols * this.rows;
    const g = new Float32Array(n).fill(Infinity);
    const came = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const heap: [number, number][] = [];
    const push = (f: number, i: number) => {
      heap.push([f, i]);
      let k = heap.length - 1;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (heap[p][0] <= heap[k][0]) break;
        [heap[p], heap[k]] = [heap[k], heap[p]];
        k = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let k = 0;
        for (;;) {
          const l = 2 * k + 1;
          const r = l + 1;
          let m = k;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]];
          k = m;
        }
      }
      return top;
    };
    const gc = goal % this.cols;
    const gr = Math.floor(goal / this.cols);
    const hfn = (i: number) => {
      const dc = Math.abs((i % this.cols) - gc);
      const dr = Math.abs(Math.floor(i / this.cols) - gr);
      return Math.max(dc, dr) + 0.414 * Math.min(dc, dr);
    };
    g[start] = 0;
    push(hfn(start), start);
    const N = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414],
    ];
    let found = false;
    while (heap.length) {
      const [, i] = pop();
      if (closed[i]) continue;
      if (i === goal) {
        found = true;
        break;
      }
      closed[i] = 1;
      const c = i % this.cols;
      const r = Math.floor(i / this.cols);
      for (const [dc, dr, cost] of N) {
        const cc = c + dc;
        const rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= this.cols || rr >= this.rows) continue;
        const j = rr * this.cols + cc;
        if (!this.free(j) || closed[j]) continue;
        if (dc && dr && (!this.free(r * this.cols + cc) || !this.free(rr * this.cols + c))) continue;
        const ng = g[i] + cost;
        if (ng < g[j]) {
          g[j] = ng;
          came[j] = i;
          push(ng + hfn(j), j);
        }
      }
    }
    if (!found) return [from, to];
    const cells: { x: number; z: number }[] = [];
    for (let i = goal; i !== -1; i = came[i]) cells.push(this.pos(i));
    cells.reverse();
    cells[0] = { ...from };
    // string pulling
    const out = [cells[0]];
    let k = 0;
    while (k < cells.length - 1) {
      let far = k + 1;
      for (let j = cells.length - 1; j > k + 1; j--) {
        if (this.sees(cells[k], cells[j])) {
          far = j;
          break;
        }
      }
      out.push(cells[far]);
      k = far;
    }
    return out;
  }
}

export function pathLength(pts: { x: number; z: number }[]) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  return d;
}
