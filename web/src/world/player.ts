// First-person walking: keys or the touch stick move, the mouse or a finger turns the head.
import type { Rect } from './layout';

const R = 0.3; // body radius
const WALK = 3.6;
const RUN = 6.2;

export class Player {
  x = 0;
  z = 0;
  yaw = 0;
  pitch = -0.08;
  bob = 0;
  speed = 0;
  keys = new Set<string>();
  stick = { x: 0, y: 0 }; // touch stick, −1…1
  cart = true; // pushing the trolley: it collides too
  // Where the trolley points. Turning the head does not turn it: it swings round
  // towards the view only while you walk, like a real trolley you push.
  cartYaw = 0;
  private wasCart = true;
  private vx = 0;
  private vz = 0;
  private phase = 0;
  private solids: Rect[] = [];
  extra: Rect[] = []; // things that move, like the parked trolley

  place(x: number, z: number, yaw: number) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.cartYaw = yaw;
    this.pitch = -0.3; // a little down: the trolley handle and your hands are in view
    this.vx = this.vz = 0;
  }

  setSolids(s: Rect[]) {
    this.solids = s;
  }

  look(dx: number, dy: number) {
    this.yaw -= dx;
    this.pitch = Math.max(-1.35, Math.min(1.2, this.pitch - dy));
  }

  get moving() {
    return this.speed > 0.2;
  }

  update(dt: number) {
    const k = this.keys;
    let f = 0;
    let s = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) f += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) s += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) s -= 1;
    f += -this.stick.y;
    s += this.stick.x;
    const len = Math.hypot(f, s);
    if (len > 1) {
      f /= len;
      s /= len;
    }
    const run = k.has('ShiftLeft') || k.has('ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > 0.95;
    const sp = run ? RUN : WALK;
    if (this.cart && !this.wasCart) this.cartYaw = this.yaw; // just took it back
    let tx: number;
    let tz: number;
    if (this.cart) {
      // with a trolley the side keys turn it (and you with it), like a real trolley; back
      // pulls it straight back, a little slower
      const turn = -s * 1.9 * dt;
      this.cartYaw += turn;
      this.yaw += turn;
      const back = f < 0 ? 0.6 : 1;
      tx = -Math.sin(this.cartYaw) * f * sp * back;
      tz = -Math.cos(this.cartYaw) * f * sp * back;
    } else {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      // forward is (−sin, −cos); right is (cos, −sin)
      tx = (-sin * f + cos * s) * sp;
      tz = (-cos * f - sin * s) * sp;
    }
    const a = 1 - Math.exp(-dt * (len ? 9 : 12));
    this.vx += (tx - this.vx) * a;
    this.vz += (tz - this.vz) * a;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.wasCart = this.cart;
    if (this.cart) {
      // steer only when pushing forward, and only towards a view within 100° of it
      const sp = Math.hypot(this.vx, this.vz);
      let d = this.yaw - this.cartYaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (f > 0.1 && sp > 0.3 && Math.abs(d) < 1.75) {
        const step = dt * 2.4 * Math.min(1, sp / WALK);
        this.cartYaw += Math.max(-step, Math.min(step, d));
      }
    }
    this.collide();
    this.speed = Math.hypot(this.vx, this.vz);
    this.phase += dt * this.speed * 2.3;
    this.bob = Math.sin(this.phase * 2) * 0.022 * Math.min(1, this.speed / WALK);
  }

  private collide() {
    // The body, and circles covering the whole trolley in front of it. The trolley
    // reaches from 0.62 m (handle) to 1.65 m (front wheels) ahead and is 0.62 m wide.
    const bodies = this.cart ? [[0, R], [0.74, 0.34], [1.04, 0.34], [1.34, 0.33], [1.58, 0.3]] : [[0, R]];
    for (let pass = 0; pass < 4; pass++) {
      for (const [off, rad] of bodies) {
        this.push(off, rad);
      }
    }
  }

  private push(off: number, rad: number) {
    {
      for (const r of this.extra.length ? [...this.solids, ...this.extra] : this.solids) {
        const h = this.cart ? this.cartYaw : this.yaw;
        const bx = this.x - Math.sin(h) * off;
        const bz = this.z - Math.cos(h) * off;
        if (bx < r.x0 - rad || bx > r.x1 + rad || bz < r.z0 - rad || bz > r.z1 + rad) continue;
        const cx = Math.max(r.x0, Math.min(bx, r.x1));
        const cz = Math.max(r.z0, Math.min(bz, r.z1));
        const dx = bx - cx;
        const dz = bz - cz;
        const d = Math.hypot(dx, dz);
        if (d >= rad) continue;
        let n: { x: number; z: number };
        if (d < 1e-6) {
          // centre inside the box: leave by the nearest side
          const out = [
            { d: bx - r.x0, x: -1, z: 0 }, { d: r.x1 - bx, x: 1, z: 0 },
            { d: bz - r.z0, x: 0, z: -1 }, { d: r.z1 - bz, x: 0, z: 1 },
          ].sort((p, q) => p.d - q.d)[0];
          n = { x: out.x, z: out.z };
          this.x += out.x * (out.d + rad);
          this.z += out.z * (out.d + rad);
        } else {
          n = { x: dx / d, z: dz / d };
          this.x += n.x * (rad - d);
          this.z += n.z * (rad - d);
        }
        // stop sliding into the wall
        const vn = this.vx * n.x + this.vz * n.z;
        if (vn < 0) {
          this.vx -= vn * n.x;
          this.vz -= vn * n.z;
        }
      }
    }
  }
}
