/** Static colliders in the ground plane: circles (trees, bushes) and oriented boxes (houses, gates). */
export class Collision {
  constructor() { this.cells = new Map(); this.size = 8; this.boxes = []; }
  key(x, z) { return `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`; }
  circle(x, z, r, top = 99) {
    const c = { x, z, r, top, on: true };
    const k = this.key(x, z);
    if (!this.cells.has(k)) this.cells.set(k, []);
    this.cells.get(k).push(c);
    return c;
  }
  box(x, z, hw, hd, angle = 0, top = 99) {
    const b = { x, z, hw, hd, c: Math.cos(angle), s: Math.sin(angle), top, on: true };
    this.boxes.push(b);
    return b;
  }
  *near(x, z) {
    const cx = Math.floor(x / this.size), cz = Math.floor(z / this.size);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const cell = this.cells.get(`${cx + i},${cz + j}`);
      if (cell) yield* cell;
    }
  }
  /** Pushes a circle out of everything it overlaps. */
  resolve(p, r) {
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.near(p.x, p.z)) {
        if (!c.on || p.y > c.top) continue;
        const dx = p.x - c.x, dz = p.z - c.z, min = c.r + r, d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 0.001;
        p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min;
      }
      for (const b of this.boxes) {
        if (!b.on || p.y > b.top) continue;
        const dx = p.x - b.x, dz = p.z - b.z;
        let lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
        const ox = b.hw + r - Math.abs(lx), oz = b.hd + r - Math.abs(lz);
        if (ox <= 0 || oz <= 0) continue;
        if (ox < oz) lx += Math.sign(lx || 1) * ox; else lz += Math.sign(lz || 1) * oz;
        p.x = b.x + lx * b.c + lz * b.s; p.z = b.z - lx * b.s + lz * b.c;
      }
    }
  }
  blocked(x, y, z) {
    for (const c of this.near(x, z)) if (c.on && y < c.top && (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) return true;
    for (const b of this.boxes) {
      if (!b.on || y > b.top) continue;
      const dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx * b.c - dz * b.s) < b.hw && Math.abs(dx * b.s + dz * b.c) < b.hd) return true;
    }
    return false;
  }
  /** Marches a ray and returns how far it gets. */
  ray(o, d, max, step = 0.4) {
    for (let t = 0; t < max; t += step) if (o.y + d.y * t < 0 || this.blocked(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)) return t;
    return max;
  }
}
