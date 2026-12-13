/**
 * 3D 디오라마 이동 · 길찾기
 * ------------------------------------------------------------
 *  · 층마다 하나의 격자(nav)를 만들어 A*로 걷습니다.
 *  · 가구는 사각형(회전 포함)으로 막고, 문이 있는 곳만 지나갑니다.
 *  · 카페 메타버스 아바타도 같은 길찾기를 씁니다.
 */

export const NAV_CELL = 0.18;
export const BODY_PAD = 0.2;

function clamp(v, a, b) {
  return v < a ? a : (v > b ? b : v);
}

export class FloorNav {
  constructor(width, depth, cell = NAV_CELL) {
    this.width = width;
    this.depth = depth;
    this.cell = cell;
    this.cols = Math.ceil(width / cell);
    this.rows = Math.ceil(depth / cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.rects = [];
  }

  _gx(x) { return Math.floor((x + this.width / 2) / this.cell); }
  _gz(z) { return Math.floor((z + this.depth / 2) / this.cell); }
  _cx(gx) { return -this.width / 2 + (gx + 0.5) * this.cell; }
  _cz(gz) { return -this.depth / 2 + (gz + 0.5) * this.cell; }
  _idx(gx, gz) { return gz * this.cols + gx; }
  _inside(gx, gz) { return gx >= 0 && gz >= 0 && gx < this.cols && gz < this.rows; }

  /** 사각형을 막습니다 (pad 만큼 여유를 두어 몸이 스치지 않게) */
  addRect(x1, z1, x2, z2, pad = BODY_PAD) {
    const ax = Math.min(x1, x2) - pad;
    const bx = Math.max(x1, x2) + pad;
    const az = Math.min(z1, z2) - pad;
    const bz = Math.max(z1, z2) + pad;
    this.rects.push([ax, az, bx, bz]);
    const gx1 = clamp(this._gx(ax), 0, this.cols - 1);
    const gx2 = clamp(this._gx(bx), 0, this.cols - 1);
    const gz1 = clamp(this._gz(az), 0, this.rows - 1);
    const gz2 = clamp(this._gz(bz), 0, this.rows - 1);
    for (let gz = gz1; gz <= gz2; gz += 1) {
      for (let gx = gx1; gx <= gx2; gx += 1) {
        this.blocked[this._idx(gx, gz)] = 1;
      }
    }
  }

  addCircle(x, z, r, pad = BODY_PAD) {
    const rr = r + pad;
    const gx1 = clamp(this._gx(x - rr), 0, this.cols - 1);
    const gx2 = clamp(this._gx(x + rr), 0, this.cols - 1);
    const gz1 = clamp(this._gz(z - rr), 0, this.rows - 1);
    const gz2 = clamp(this._gz(z + rr), 0, this.rows - 1);
    for (let gz = gz1; gz <= gz2; gz += 1) {
      for (let gx = gx1; gx <= gx2; gx += 1) {
        const dx = this._cx(gx) - x;
        const dz = this._cz(gz) - z;
        if (dx * dx + dz * dz <= rr * rr) this.blocked[this._idx(gx, gz)] = 1;
      }
    }
    this.rects.push([x - rr, z - rr, x + rr, z + rr]);
  }

  isBlocked(x, z) {
    const gx = this._gx(x);
    const gz = this._gz(z);
    if (!this._inside(gx, gz)) return true;
    return this.blocked[this._idx(gx, gz)] === 1;
  }

  /** 몸이 지나갈 수 없는 지점인지 (격자 + 여유 반경) */
  blockedAt(x, z, radius = 0) {
    if (radius <= 0.001) return this.isBlocked(x, z);
    const steps = 8;
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      if (this.isBlocked(x + Math.cos(a) * radius, z + Math.sin(a) * radius)) return true;
    }
    return this.isBlocked(x, z);
  }

  nearestFree(x, z, maxR = 2.4) {
    if (!this.isBlocked(x, z)) return { x, z };
    for (let r = this.cell; r <= maxR; r += this.cell) {
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2 + (r * 3.7);
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (!this.isBlocked(px, pz)) return { x: px, z: pz };
      }
    }
    return null;
  }

  lineClear(x1, z1, x2, z2) {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(1, Math.ceil(dist / (this.cell * 0.28)));
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      if (this.isBlocked(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return false;
    }
    return true;
  }

  /** A* (8방향) → 부드러운 경유지 목록 */
  findPath(from, to) {
    if (!from || !to) return [];
    let start = this.nearestFree(from.x, from.z, 1.4);
    let goal = this.nearestFree(to.x, to.z, 1.6);
    if (!start || !goal) return [];
    const sx = clamp(this._gx(start.x), 0, this.cols - 1);
    const sz = clamp(this._gz(start.z), 0, this.rows - 1);
    const tx = clamp(this._gx(goal.x), 0, this.cols - 1);
    const tz = clamp(this._gz(goal.z), 0, this.rows - 1);
    if (sx === tx && sz === tz) return [{ x: goal.x, z: goal.z }];

    const total = this.cols * this.rows;
    const open = [sz * this.cols + sx];
    const came = new Int32Array(total).fill(-1);
    const gScore = new Float32Array(total).fill(Infinity);
    const closed = new Uint8Array(total);
    const startIdx = sz * this.cols + sx;
    const goalIdx = tz * this.cols + tx;
    gScore[startIdx] = 0;
    const heur = (gx, gz) => {
      const dx = Math.abs(gx - tx);
      const dz = Math.abs(gz - tz);
      return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
    };
    const fScore = new Map();
    fScore.set(startIdx, heur(sx, sz));
    let guard = 0;
    while (open.length && guard < 40000) {
      guard += 1;
      // 가장 비용이 낮은 칸
      let bestAt = 0;
      let bestF = Infinity;
      for (let i = 0; i < open.length; i += 1) {
        const f = fScore.get(open[i]) || Infinity;
        if (f < bestF) { bestF = f; bestAt = i; }
      }
      const current = open.splice(bestAt, 1)[0];
      if (current === goalIdx) break;
      closed[current] = 1;
      const cx = current % this.cols;
      const cz = Math.floor(current / this.cols);
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dz) continue;
          const nx = cx + dx;
          const nz = cz + dz;
          if (!this._inside(nx, nz)) continue;
          const ni = nz * this.cols + nx;
          if (closed[ni] || this.blocked[ni]) continue;
          if (dx && dz) {
            // 대각선은 양옆이 모두 뚫려 있어야
            if (this.blocked[cz * this.cols + nx] || this.blocked[nz * this.cols + cx]) continue;
          }
          const step = (dx && dz) ? Math.SQRT2 : 1;
          const tentative = gScore[current] + step;
          if (tentative + 1e-6 < gScore[ni]) {
            came[ni] = current;
            gScore[ni] = tentative;
            fScore.set(ni, tentative + heur(nx, nz));
            if (!open.includes(ni)) open.push(ni);
          }
        }
      }
    }
    if (came[goalIdx] === -1 && goalIdx !== startIdx) return [];
    // 역추적
    const cells = [];
    let cur = goalIdx;
    let guard2 = 0;
    while (cur !== -1 && guard2 < total) {
      cells.push(cur);
      if (cur === startIdx) break;
      cur = came[cur];
      guard2 += 1;
    }
    cells.reverse();
    const raw = cells.map((idx) => ({ x: this._cx(idx % this.cols), z: this._cz(Math.floor(idx / this.cols)) }));
    raw[0] = { x: start.x, z: start.z };
    raw.push({ x: goal.x, z: goal.z });
    // 시야가 트인 곳은 건너뛰어 부드럽게
    const out = [raw[0]];
    let i = 0;
    while (i < raw.length - 1) {
      let j = raw.length - 1;
      for (; j > i + 1; j -= 1) {
        if (this.lineClear(raw[i].x, raw[i].z, raw[j].x, raw[j].z)) break;
      }
      out.push(raw[j]);
      i = j;
    }
    return out.slice(1);
  }

  /** 자유로운 자리 하나 (스폰·산책용) */
  randomFree(rng, near) {
    for (let i = 0; i < 40; i += 1) {
      const x = (rng() - 0.5) * (this.width - 1.0);
      const z = (rng() - 0.5) * (this.depth - 1.0);
      if (!this.isBlocked(x, z)) {
        if (near && Math.hypot(x - near.x, z - near.z) > 4.5) continue;
        return { x, z };
      }
    }
    return this.nearestFree(0, 0, 4);
  }
}
