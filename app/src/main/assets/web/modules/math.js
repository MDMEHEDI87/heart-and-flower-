/**
 * Core mathematical utilities, seeded PRNG, vector/matrix helpers,
 * smooth Hermite/PCHIP splines, and SDF primitives ported faithfully
 * from flowers_grew.py.
 *
 * Coordinate convention (matches flowers_grew.py verbatim):
 *   +X = viewer's right
 *   +Y = away from viewer (posterior)
 *   -Y = toward viewer (anterior / front)
 *   +Z = up (superior / toward aortic crown)
 */

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gaussian(rng) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

// 3-component vector helpers (plain arrays or typed offsets)
export const v3 = (x = 0, y = 0, z = 0) => [x, y, z];
export const v3Add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const v3Sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const v3Scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const v3Dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const v3Len = (a) => Math.hypot(a[0], a[1], a[2]);
export const v3Cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const v3Norm = (a) => {
  const l = Math.max(Math.hypot(a[0], a[1], a[2]), 1e-9);
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const v3Mix = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/**
 * Build an orthonormal 3x3 basis (column-major) whose local +Z aligns with normal `n`,
 * rotated around local +Z by `roll`.
 */
export function basisFromNormal(n, roll = 0) {
  const g = v3Norm(n);
  const ref = Math.abs(g[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const bx = v3Norm(v3Cross(ref, g));
  const by = v3Cross(g, bx);
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const x = [
    bx[0] * c + by[0] * s,
    bx[1] * c + by[1] * s,
    bx[2] * c + by[2] * s,
  ];
  const y = [
    -bx[0] * s + by[0] * c,
    -bx[1] * s + by[1] * c,
    -bx[2] * s + by[2] * c,
  ];
  return [x[0], x[1], x[2], y[0], y[1], y[2], g[0], g[1], g[2]];
}

// Column-major 4x4 perspective matrix
export function mat4Perspective(fovyRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovyRad * 0.5);
  const nf = 1.0 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

// Column-major 4x4 lookAt matrix (right-handed, arbitrary up)
export function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl; zy /= zl; zz /= zl;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  let xl = Math.hypot(xx, xy, xz);
  if (xl < 1e-6) {
    // Fallback when looking nearly straight down/up +Z
    const fb = [0, 1, 0];
    xx = fb[1] * zz - fb[2] * zy;
    xy = fb[2] * zx - fb[0] * zz;
    xz = fb[0] * zy - fb[1] * zx;
    xl = Math.hypot(xx, xy, xz) || 1;
  }
  xx /= xl; xy /= xl; xz /= xl;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const out = new Float32Array(16);
  out[0] = xx; out[4] = xy; out[8] = xz;
  out[1] = yx; out[5] = yy; out[9] = yz;
  out[2] = zx; out[6] = zy; out[10] = zz;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}

export function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4];
    const b1 = b[i * 4 + 1];
    const b2 = b[i * 4 + 2];
    const b3 = b[i * 4 + 3];
    out[i * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[i * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[i * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[i * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

/**
 * Monotone cubic Hermite interpolator (PCHIP), matching scipy.interpolate.PchipInterpolator
 * used for camera trajectory & lens elevation curves in flowers_grew.py.
 */
export function makePchip(xs, ys) {
  const n = xs.length;
  const h = new Array(n - 1);
  const delta = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    delta[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const m = new Array(n).fill(0);
  if (n === 2) {
    m[0] = delta[0];
    m[1] = delta[0];
  } else {
    for (let i = 1; i < n - 1; i++) {
      if (delta[i - 1] * delta[i] > 0) {
        const w1 = 2 * h[i] + h[i - 1];
        const w2 = h[i] + 2 * h[i - 1];
        m[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
      } else {
        m[i] = 0;
      }
    }
    const edge = (h0, h1, d0, d1) => {
      let d = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
      if (Math.sign(d) !== Math.sign(d0)) d = 0;
      else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(d) > Math.abs(3 * d0)) {
        d = 3 * d0;
      }
      return d;
    };
    m[0] = edge(h[0], h[1], delta[0], delta[1]);
    m[n - 1] = edge(h[n - 2], h[n - 3], delta[n - 2], delta[n - 3]);
  }
  return function evalSpline(x) {
    const t = clamp(x, xs[0], xs[n - 1]);
    let lo = 0;
    let hi = n - 2;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (xs[mid + 1] < t) lo = mid + 1;
      else hi = mid;
    }
    const seg = h[lo];
    const u = (t - xs[lo]) / seg;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * ys[lo] +
      (u3 - 2 * u2 + u) * seg * m[lo] +
      (-2 * u3 + 3 * u2) * ys[lo + 1] +
      (u3 - u2) * seg * m[lo + 1]
    );
  };
}

/**
 * Smooth minimum polynomial (exact port of smin in flowers_grew.py).
 */
export function smin(a, b, k) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b * (1 - h) + a * h - k * h * (1 - h);
}

/**
 * Cubic Bezier polyline generator (exact port of bow() in flowers_grew.py).
 */
export function bezierBow(P, n = 22) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const mt = 1 - t;
    const w0 = mt * mt * mt;
    const w1 = 3 * mt * mt * t;
    const w2 = 3 * mt * t * t;
    const w3 = t * t * t;
    pts.push([
      w0 * P[0][0] + w1 * P[1][0] + w2 * P[2][0] + w3 * P[3][0],
      w0 * P[0][1] + w1 * P[1][1] + w2 * P[2][1] + w3 * P[3][1],
      w0 * P[0][2] + w1 * P[1][2] + w2 * P[2][2] + w3 * P[3][2],
    ]);
  }
  return pts;
}

export function straightLine(a, b, n = 6) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    pts.push([
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ]);
  }
  return pts;
}

/**
 * SDF for a tapered rounded capsule/cone segment (exact port of cone()).
 */
export function sdfCone(px, py, pz, a, b, ra, rb) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const dd = dx * dx + dy * dy + dz * dz;
  const t = clamp(((px - a[0]) * dx + (py - a[1]) * dy + (pz - a[2]) * dz) / dd, 0, 1);
  const qx = px - a[0] - t * dx;
  const qy = py - a[1] - t * dy;
  const qz = pz - a[2] - t * dz;
  const st = t * t * (3 - 2 * t) * 0.35 + 0.65 * t;
  return Math.hypot(qx, qy, qz) - (ra + (rb - ra) * st);
}

/**
 * SDF for an ellipsoid (exact port of egg()).
 */
export function sdfEgg(px, py, pz, c, r) {
  const qx = (px - c[0]) / r[0];
  const qy = (py - c[1]) / r[1];
  const qz = (pz - c[2]) / r[2];
  const k = Math.hypot(qx, qy, qz);
  return (k - 1) * Math.min(r[0], r[1], r[2]);
}

/**
 * SDF for a round pipe along a polyline, optionally capped flat at the far end.
 */
export function sdfPipe(px, py, pz, line, r, cut = true) {
  let d = 9.0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const wx = b[0] - a[0];
    const wy = b[1] - a[1];
    const wz = b[2] - a[2];
    const ww = wx * wx + wy * wy + wz * wz;
    const t = clamp(((px - a[0]) * wx + (py - a[1]) * wy + (pz - a[2]) * wz) / ww, 0, 1);
    const qx = px - a[0] - t * wx;
    const qy = py - a[1] - t * wy;
    const qz = pz - a[2] - t * wz;
    const di = Math.hypot(qx, qy, qz) - r;
    if (di < d) d = di;
  }
  if (cut) {
    const last = line[line.length - 1];
    const prev = line[line.length - 2];
    const n = v3Norm(v3Sub(last, prev));
    const cap = (px - last[0]) * n[0] + (py - last[1]) * n[1] + (pz - last[2]) * n[2];
    if (cap > d) d = cap;
  }
  return d;
}
