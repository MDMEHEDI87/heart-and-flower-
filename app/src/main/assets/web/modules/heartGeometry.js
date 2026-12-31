/**
 * Anatomical heart SDF, Surface Nets core mesher, Poisson-disc flower planting,
 * region tagging (crimson ventricles, royal-purple vessels/atria, coronary gold seam),
 * and recursive epicardial coronary artery branching — ported directly from flowers_grew.py.
 */

import {
  mulberry32,
  gaussian,
  clamp,
  smoothstep,
  smin,
  bezierBow,
  straightLine,
  sdfCone,
  sdfEgg,
  sdfPipe,
  v3Norm,
  v3Cross,
  v3Sub,
  v3Dot,
  basisFromNormal,
} from './math.js';

// Exact aortic crown mouth coordinates from flowers_grew.py
export const MOUTH = [-0.03, 0.04, 1.0];
export const HEART_CENTER = [0.02, -0.02, 0.06];
export const ROOM_CENTER = [0.06, 0.03, -0.04];

// Major anatomical vessels from flowers_grew.py
export const AORTA = straightLine([MOUTH[0], MOUTH[1], 0.10], [MOUTH[0], MOUTH[1], MOUTH[2]], 6);
export const ARCH = bezierBow([
  [MOUTH[0] + 0.05, MOUTH[1] + 0.02, 0.62],
  [0.18, 0.10, 1.00],
  [0.50, 0.26, 0.98],
  [0.60, 0.36, 0.42],
], 20);
export const LUNG = bezierBow([
  [0.13, -0.40, 0.20],
  [0.16, -0.42, 0.56],
  [0.24, -0.30, 0.76],
  [0.52, -0.14, 0.86],
], 18);
export const CAVA = bezierBow([
  [-0.47, 0.02, 0.20],
  [-0.48, 0.03, 0.50],
  [-0.47, 0.05, 0.70],
  [-0.45, 0.05, 0.84],
], 16);
export const LOW = bezierBow([
  [-0.40, 0.16, -0.10],
  [-0.44, 0.18, -0.35],
  [-0.47, 0.18, -0.50],
  [-0.46, 0.18, -0.70],
], 14);
export const SIDE = [
  straightLine([0.50, 0.20, 0.36], [0.93, 0.10, 0.47], 6),
  straightLine([0.50, 0.24, 0.18], [0.94, 0.18, 0.20], 6),
  straightLine([-0.45, 0.24, 0.30], [-0.88, 0.22, 0.38], 6),
  straightLine([-0.45, 0.24, 0.12], [-0.87, 0.24, 0.12], 6),
];

const VESSEL_SPECS = [
  { line: AORTA, r: 0.185, k: 0.07 },
  { line: ARCH, r: 0.145, k: 0.06 },
  { line: LUNG, r: 0.148, k: 0.07 },
  { line: CAVA, r: 0.125, k: 0.06 },
  { line: LOW, r: 0.10, k: 0.05 },
  ...SIDE.map((s) => ({ line: s, r: 0.078, k: 0.05 })),
];

/**
 * Exact outer anatomical heart SDF (flowers_grew.py outer(p)).
 */
export function outerSDF(x, y, z) {
  const lv = sdfCone(x, y, z, [0.17, 0.08, 0.02], [0.44, -0.08, -0.88], 0.53, 0.19);
  const rv = sdfCone(x, y, z, [-0.20, -0.12, 0.0], [0.22, -0.17, -0.66], 0.48, 0.24);
  let d = smin(lv, rv, 0.055);
  d = smin(d, sdfEgg(x, y, z, [-0.50, 0.02, 0.24], [0.27, 0.32, 0.34]), 0.07);
  d = smin(d, sdfEgg(x, y, z, [0.50, -0.02, 0.34], [0.20, 0.27, 0.17]), 0.05);
  d = smin(d, sdfEgg(x, y, z, [0.02, 0.16, 0.32], [0.52, 0.34, 0.24]), 0.10);

  for (let i = 0; i < VESSEL_SPECS.length; i++) {
    const v = VESSEL_SPECS[i];
    const pd = sdfPipe(x, y, z, v.line, v.r, true);
    d = smin(d, pd, v.k);
  }
  const ripple =
    0.010 *
    Math.sin(9 * x + 4 * z) *
    Math.sin(8 * y - 5 * z + 1) *
    (1 - smoothstep(0.2, 0.5, z));
  return Math.max(d + ripple, z - MOUTH[2]);
}

export function outerNormal(x, y, z, eps = 0.012) {
  const gx = outerSDF(x + eps, y, z) - outerSDF(x - eps, y, z);
  const gy = outerSDF(x, y + eps, z) - outerSDF(x, y - eps, z);
  const gz = outerSDF(x, y, z + eps) - outerSDF(x, y, z - eps);
  return v3Norm([gx, gy, gz]);
}

export function outerAO(x, y, z, nx, ny, nz) {
  const a1 = clamp(outerSDF(x + nx * 0.06, y + ny * 0.06, z + nz * 0.06) / 0.06, 0, 1);
  const a2 = clamp(outerSDF(x + nx * 0.16, y + ny * 0.16, z + nz * 0.16) / 0.16, 0, 1);
  const a3 = clamp(outerSDF(x + nx * 0.34, y + ny * 0.34, z + nz * 0.34) / 0.34, 0, 1);
  return clamp(0.40 * a1 + 0.35 * a2 + 0.25 * a3, 0, 1);
}

function projectToSurface(p) {
  let x = p[0], y = p[1], z = p[2];
  for (let i = 0; i < 5; i++) {
    const d = outerSDF(x, y, z);
    const n = outerNormal(x, y, z, 0.01);
    x -= n[0] * d;
    y -= n[1] * d;
    z -= n[2] * d;
  }
  return [x, y, z];
}

/**
 * Pure-JS Surface Nets mesher on outerSDF.
 * Produces smooth anatomical heart geometry with zero external lookup tables.
 */
function buildSurfaceNetsMesh(step = 0.062) {
  const x0 = -1.04, y0 = -0.78, z0 = -1.16;
  const x1 = 1.06, y1 = 0.72, z1 = 1.06;
  const nx = Math.ceil((x1 - x0) / step) + 1;
  const ny = Math.ceil((y1 - y0) / step) + 1;
  const nz = Math.ceil((z1 - z0) / step) + 1;

  const field = new Float32Array(nx * ny * nz);
  const idx = (i, j, k) => (k * ny + j) * nx + i;

  for (let k = 0; k < nz; k++) {
    const z = z0 + k * step;
    for (let j = 0; j < ny; j++) {
      const y = y0 + j * step;
      for (let i = 0; i < nx; i++) {
        field[idx(i, j, k)] = outerSDF(x0 + i * step, y, z);
      }
    }
  }

  const cubeCorners = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const cubeEdges = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const cellToVert = new Int32Array(nx * ny * nz).fill(-1);
  const verts = [];
  const norms = [];
  const aos = [];
  const vals = new Float32Array(8);

  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const v = field[idx(i + cubeCorners[c][0], j + cubeCorners[c][1], k + cubeCorners[c][2])];
          vals[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;

        let sx = 0, sy = 0, sz = 0, count = 0;
        for (let e = 0; e < 12; e++) {
          const c0 = cubeEdges[e][0];
          const c1 = cubeEdges[e][1];
          const v0 = vals[c0];
          const v1 = vals[c1];
          if ((v0 < 0) === (v1 < 0)) continue;
          const t = v0 / (v0 - v1);
          sx += cubeCorners[c0][0] + t * (cubeCorners[c1][0] - cubeCorners[c0][0]);
          sy += cubeCorners[c0][1] + t * (cubeCorners[c1][1] - cubeCorners[c0][1]);
          sz += cubeCorners[c0][2] + t * (cubeCorners[c1][2] - cubeCorners[c0][2]);
          count++;
        }
        if (count === 0) continue;
        let px = x0 + (i + sx / count) * step;
        let py = y0 + (j + sy / count) * step;
        let pz = z0 + (k + sz / count) * step;
        // One subtle Newton snap for razor-accurate silhouette
        const d0 = outerSDF(px, py, pz);
        const n = outerNormal(px, py, pz, 0.015);
        px -= n[0] * d0 * 0.85;
        py -= n[1] * d0 * 0.85;
        pz -= n[2] * d0 * 0.85;

        const vi = verts.length / 3;
        cellToVert[idx(i, j, k)] = vi;
        verts.push(px, py, pz);
        norms.push(n[0], n[1], n[2]);
        aos.push(outerAO(px, py, pz, n[0], n[1], n[2]));
      }
    }
  }

  const tris = [];
  const pushQuad = (a, b, c, d) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // Check winding against stored normal
    const ax = verts[a * 3], ay = verts[a * 3 + 1], az = verts[a * 3 + 2];
    const bx = verts[b * 3], by = verts[b * 3 + 1], bz = verts[b * 3 + 2];
    const cx = verts[c * 3], cy = verts[c * 3 + 1], cz = verts[c * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const fnx = uy * vz - uz * vy;
    const fny = uz * vx - ux * vz;
    const fnz = ux * vy - uy * vx;
    const dot = fnx * norms[a * 3] + fny * norms[a * 3 + 1] + fnz * norms[a * 3 + 2];
    if (dot >= 0) {
      tris.push(a, b, c, a, c, d);
    } else {
      tris.push(a, c, b, a, d, c);
    }
  };

  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const s0 = field[idx(i, j, k)] < 0;
        if (s0 !== (field[idx(i + 1, j, k)] < 0)) {
          pushQuad(
            cellToVert[idx(i, j - 1, k - 1)],
            cellToVert[idx(i, j, k - 1)],
            cellToVert[idx(i, j, k)],
            cellToVert[idx(i, j - 1, k)]
          );
        }
        if (s0 !== (field[idx(i, j + 1, k)] < 0)) {
          pushQuad(
            cellToVert[idx(i - 1, j, k - 1)],
            cellToVert[idx(i - 1, j, k)],
            cellToVert[idx(i, j, k)],
            cellToVert[idx(i, j, k - 1)]
          );
        }
        if (s0 !== (field[idx(i, j, k + 1)] < 0)) {
          pushQuad(
            cellToVert[idx(i - 1, j - 1, k)],
            cellToVert[idx(i, j - 1, k)],
            cellToVert[idx(i, j, k)],
            cellToVert[idx(i - 1, j, k)]
          );
        }
      }
    }
  }

  return {
    positions: new Float32Array(verts),
    normals: new Float32Array(norms),
    ao: new Float32Array(aos),
    indices: new Uint32Array(tris),
  };
}

/**
 * Spatial hash grid for ultra-fast Poisson-disc flower placement (JS equivalent of cKDTree).
 */
class SpatialHash {
  constructor(cellSize) {
    this.cs = cellSize;
    this.inv = 1 / cellSize;
    this.map = new Map();
  }
  _key(ix, iy, iz) {
    return ((ix + 64) << 14) ^ ((iy + 64) << 7) ^ (iz + 64);
  }
  canPlace(x, y, z, minDist) {
    const r2 = minDist * minDist;
    const cx = Math.floor(x * this.inv);
    const cy = Math.floor(y * this.inv);
    const cz = Math.floor(z * this.inv);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const bucket = this.map.get(this._key(cx + dx, cy + dy, cz + dz));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i += 3) {
            const ox = bucket[i] - x;
            const oy = bucket[i + 1] - y;
            const oz = bucket[i + 2] - z;
            if (ox * ox + oy * oy + oz * oz < r2) return false;
          }
        }
      }
    }
    return true;
  }
  insert(x, y, z) {
    const k = this._key(
      Math.floor(x * this.inv),
      Math.floor(y * this.inv),
      Math.floor(z * this.inv)
    );
    let bucket = this.map.get(k);
    if (!bucket) {
      bucket = [];
      this.map.set(k, bucket);
    }
    bucket.push(x, y, z);
  }
}

/**
 * Recursive coronary artery tree hugging the anatomical heart exterior (flowers_grew.py grow()).
 */
function buildCoronaryVessels() {
  const rng = mulberry32(21);
  const branches = [];

  function growBranch(start, dir, length, width, colorType, depth) {
    const st = 0.036;
    const pts = [projectToSurface(start)];
    const widths = [width * 0.45];
    const steps = Math.max(4, Math.floor(length / st));
    let d = v3Norm(dir);
    let turn = 0;

    for (let s = 0; s < steps; s++) {
      const x = pts[pts.length - 1];
      const nn = outerNormal(x[0], x[1], x[2], 0.014);
      turn = turn * 0.80 + gaussian(rng) * 0.12;
      let tip = v3Sub([0.42, -0.10, -1.02], x);
      const tDot = v3Dot(tip, nn);
      tip = [tip[0] - nn[0] * tDot, tip[1] - nn[1] * tDot, tip[2] - nn[2] * tDot];
      const tipN = v3Norm(tip);

      const dDot = v3Dot(d, nn);
      let dd = v3Norm([d[0] - nn[0] * dDot, d[1] - nn[1] * dDot, d[2] - nn[2] * dDot]);
      dd = v3Norm([dd[0] + tipN[0] * 0.18, dd[1] + tipN[1] * 0.18, dd[2] + tipN[2] * 0.18]);
      const sd = v3Cross(nn, dd);
      dd = v3Norm([dd[0] + sd[0] * turn, dd[1] + sd[1] * turn, dd[2] + sd[2] * turn]);

      const y = projectToSurface([x[0] + dd[0] * st, x[1] + dd[1] * st, x[2] + dd[2] * st]);
      if (y[2] > 0.44 || Math.hypot(y[0] - x[0], y[1] - x[1], y[2] - x[2]) > 2.3 * st) break;

      const w = width * (1 - 0.72 * ((s + 1) / steps)) * Math.min(1, 0.40 + s * 0.12);
      pts.push(y);
      widths.push(w);
      d = dd;

      if (depth > 0 && s > 1 && s % (depth > 1 ? 4 : 5) === (depth > 1 ? 1 : 3) && steps - s > 4) {
        const sign = (Math.floor(s / 4) + depth) % 2 === 0 ? 1 : -1;
        const an = sign * (0.70 + 0.25 * rng());
        const bdir = [
          dd[0] * Math.cos(an) + sd[0] * Math.sin(an),
          dd[1] * Math.cos(an) + sd[1] * Math.sin(an),
          dd[2] * Math.cos(an) + sd[2] * Math.sin(an),
        ];
        growBranch(y, bdir, (steps - s) * st * (0.50 + 0.35 * rng()), w * 0.62, colorType, depth - 1);
      }
    }

    if (pts.length > 3) {
      // Lift slightly above heart core surface
      const lifted = pts.map((p, i) => {
        const n = outerNormal(p[0], p[1], p[2], 0.015);
        const off = 0.032 + widths[i] * 0.7;
        return [p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off];
      });
      branches.push({ pts: lifted, widths, colorType });
    }
  }

  // Exact seed roots from flowers_grew.py
  growBranch([0.27, -0.66, 0.18], [0.12, 0.0, -1], 1.40, 0.012, 0, 2);
  growBranch([0.33, -0.62, 0.16], [0.30, 0.1, -1], 1.32, 0.0095, 1, 2);
  growBranch([-0.22, -0.62, 0.20], [-1.0, 0.2, -0.50], 1.28, 0.011, 0, 2);
  growBranch([-0.30, -0.52, 0.08], [-0.7, 0.3, -1], 1.12, 0.0085, 1, 2);
  growBranch([0.02, -0.66, 0.04], [-0.25, 0, -1], 0.92, 0.0080, 0, 2);
  growBranch([0.60, -0.30, 0.12], [0.6, 0.4, -0.9], 1.02, 0.0095, 0, 2);
  growBranch([0.68, -0.12, 0.14], [0.5, 0.6, -0.9], 0.96, 0.0082, 1, 2);
  growBranch([-0.60, -0.24, 0.40], [-0.3, 0.2, -1], 0.58, 0.0075, 1, 1);
  growBranch([0.52, -0.24, 0.46], [0.4, -0.1, -1], 0.42, 0.0075, 0, 1);
  growBranch([-0.10, 0.60, 0.10], [0.1, 0.0, -1], 1.15, 0.011, 1, 2);
  growBranch([0.30, 0.60, 0.10], [0.2, 0.0, -1], 1.15, 0.011, 0, 2);

  // Convert branches to flat triangle-strip ribbons facing outward for thick WebGL rendering
  const positions = [];
  const uvs = [];
  const meta = []; // (distFromTop, colorType, side)
  const indices = [];

  for (let b = 0; b < branches.length; b++) {
    const { pts, widths, colorType } = branches[b];
    const baseVert = positions.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(pts.length - 1, i + 1)];
      const tang = v3Norm(v3Sub(pNext, pPrev));
      const norm = outerNormal(p[0], p[1], p[2], 0.015);
      const side = v3Norm(v3Cross(tang, norm));
      const hw = widths[i] * 1.15;
      const waveDist = clamp((MOUTH[2] - p[2]) / 2.0, 0, 1);

      positions.push(
        p[0] - side[0] * hw, p[1] - side[1] * hw, p[2] - side[2] * hw,
        p[0] + side[0] * hw, p[1] + side[1] * hw, p[2] + side[2] * hw
      );
      const u = i / (pts.length - 1);
      uvs.push(u, -1, u, 1);
      meta.push(waveDist, colorType, u, waveDist, colorType, u);

      if (i < pts.length - 1) {
        const v0 = baseVert + i * 2;
        indices.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    uvs: new Float32Array(uvs),
    meta: new Float32Array(meta),
    indices: new Uint32Array(indices),
  };
}

/**
 * Classifies anatomical heart surface region to reproduce the rich crimson,
 * royal purple/magenta, cobalt collar, and golden coronary seam seen in the video.
 */
function classifyPoint(px, py, pz, rng) {
  const dLung = sdfPipe(px, py, pz, LUNG, 0, false);
  const dArch = sdfPipe(px, py, pz, ARCH, 0, false);
  const dAorta = sdfPipe(px, py, pz, AORTA.slice(2), 0, false);
  const dCava = sdfPipe(px, py, pz, CAVA, 0, false);
  const dLow = sdfPipe(px, py, pz, LOW, 0, false);
  let dSide = 9.0;
  for (let i = 0; i < SIDE.length; i++) {
    const ds = sdfPipe(px, py, pz, SIDE[i].slice(1), 0, false);
    if (ds < dSide) dSide = ds;
  }

  // Right atrium / left atrium lobes -> lush purple/violet clusters like 00:00 & 00:09
  const dRightAtrium = sdfEgg(px, py, pz, [-0.50, 0.02, 0.24], [0.29, 0.34, 0.36]);
  const dLeftAtrium = sdfEgg(px, py, pz, [0.50, -0.02, 0.34], [0.24, 0.31, 0.24]);
  const dUpperBack = sdfEgg(px, py, pz, [0.02, 0.16, 0.32], [0.54, 0.36, 0.26]);

  // Gold coronary seam & interventricular sulcus (matches fatw in flowers_grew.py)
  const lv = sdfCone(px, py, pz, [0.17, 0.08, 0.02], [0.44, -0.08, -0.88], 0.53, 0.19);
  const rv = sdfCone(px, py, pz, [-0.20, -0.12, 0.0], [0.22, -0.17, -0.66], 0.48, 0.24);
  const seam = Math.abs(lv - rv);
  const crownWave = pz - (0.19 + 0.10 * Math.sin(px * 2.2) + 0.03 * Math.sin(px * 17 + py * 9));
  const onCrownBand = Math.abs(crownWave) < 0.052 && py < 0.18;
  const onSeptum = seam < 0.042 && pz > -0.78 && pz < 0.14 && py < 0.10;

  if (dAorta < 0.225 && pz > 0.62) {
    // Upper aortic neck right beneath electric-blue crown
    return 2; // indigo-cobalt collar
  }
  if (
    (dLung < 0.21 && pz > 0.26) ||
    (dArch < 0.185 && pz > 0.35) ||
    (dCava < 0.175 && (pz > 0.25 || pz < -0.45)) ||
    (dLow < 0.15 && pz < -0.42 && px < -0.28) ||
    (dSide < 0.13 && Math.abs(px) > 0.55) ||
    (dRightAtrium < 0.075 && pz > 0.10) ||
    (dLeftAtrium < 0.095 && pz > 0.14) ||
    (dUpperBack < 0.04 && pz > 0.36 && py > 0.0)
  ) {
    return 1; // royal purple / magenta / orchid
  }
  if (dAorta < 0.22 && pz > 0.40) {
    return 1;
  }
  if ((onCrownBand || onSeptum) && rng() < 0.80) {
    return 3; // warm golden-amber / chartreuse coronary florets
  }
  return 0; // velvety deep crimson / scarlet ventricles
}

/**
 * Generates all anatomical heart assets once at startup (~55ms total on mobile).
 */
export function generateHeartData(maxFlowers = 2600) {
  const coreMesh = buildSurfaceNetsMesh(0.064);
  const vessels = buildCoronaryVessels();

  // Compute triangle areas on Surface Nets mesh for uniform area-weighted sampling
  const { positions, normals, indices } = coreMesh;
  const triCount = indices.length / 3;
  const cdf = new Float32Array(triCount);
  let totalArea = 0;

  for (let t = 0; t < triCount; t++) {
    const a = indices[t * 3] * 3;
    const b = indices[t * 3 + 1] * 3;
    const c = indices[t * 3 + 2] * 3;
    const ux = positions[b] - positions[a];
    const uy = positions[b + 1] - positions[a + 1];
    const uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a];
    const vy = positions[c + 1] - positions[a + 1];
    const vz = positions[c + 2] - positions[a + 2];
    const area = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    totalArea += area;
    cdf[t] = totalArea;
  }

  const rng = mulberry32(11);
  const grid = new SpatialHash(0.048);

  // Sample candidates and apply Poisson-disc spacing
  const fPos = [];
  const fBasis = []; // 3x3 column-major (9 floats)
  const fMeta = []; // scale, kind, ao, seed, waveDist, gain, shade, rim
  const target = maxFlowers;
  const minGapBase = maxFlowers >= 2400 ? 0.056 : 0.066;

  // Binary search helper on CDF
  const pickTri = (u) => {
    const goal = u * totalArea;
    let lo = 0;
    let hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < goal) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  // Exact key & rim light directions from flowers_grew.py
  const keyDir = v3Norm([-0.50, -0.66, 0.60]);
  const rimDir = v3Norm([0.85, 0.30, 0.25]);

  const attempts = Math.min(28000, maxFlowers * 10);
  for (let i = 0; i < attempts && fMeta.length / 8 < target; i++) {
    const t = pickTri(rng());
    const a = indices[t * 3] * 3;
    const b = indices[t * 3 + 1] * 3;
    const c = indices[t * 3 + 2] * 3;
    let r1 = rng();
    let r2 = rng();
    if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
    const r0 = 1 - r1 - r2;

    const px = positions[a] * r0 + positions[b] * r1 + positions[c] * r2;
    const py = positions[a + 1] * r0 + positions[b + 1] * r1 + positions[c + 1] * r2;
    const pz = positions[a + 2] * r0 + positions[b + 2] * r1 + positions[c + 2] * r2;

    // Leave the top aortic mouth open so the glowing electric-blue crown & tunnel are unobstructed
    if (pz > MOUTH[2] - 0.035 && Math.hypot(px - MOUTH[0], py - MOUTH[1]) < 0.145) continue;

    const kind = classifyPoint(px, py, pz, rng);
    const gap = kind === 0 ? minGapBase : kind === 3 ? minGapBase * 0.86 : minGapBase * 0.90;
    if (!grid.canPlace(px, py, pz, gap)) continue;
    grid.insert(px, py, pz);

    const n0 = outerNormal(px, py, pz, 0.014);
    const ao = outerAO(px, py, pz, n0[0], n0[1], n0[2]);
    // Organic tilt jitter
    const nJit = v3Norm([
      n0[0] + gaussian(rng) * 0.20,
      n0[1] + gaussian(rng) * 0.20,
      n0[2] + gaussian(rng) * 0.20,
    ]);
    const basis = basisFromNormal(nJit, rng() * Math.PI * 2);

    const lDot = clamp(v3Dot(n0, keyDir), 0, 1);
    const frontFill = clamp(-n0[1], 0, 1);
    const shade = clamp(
      (0.18 + 0.84 * Math.pow(lDot, 1.25) + 0.20 * frontFill) * (0.14 + 0.86 * Math.pow(ao, 1.3)),
      0,
      1
    );
    const rim = Math.pow(clamp(v3Dot(n0, rimDir), 0, 1), 2.0) * (0.28 + 0.72 * ao);

    const rScale = rng();
    const scale =
      (kind === 3 ? 0.056 : kind === 2 ? 0.068 : kind === 1 ? 0.072 : 0.078) *
      (0.76 + 0.50 * rScale);

    // Subtle lift slightly outward so curved petals hug tightly without sinking
    const lift = scale * 0.22;
    fPos.push(px + n0[0] * lift, py + n0[1] * lift, pz + n0[2] * lift);
    for (let k = 0; k < 9; k++) fBasis.push(basis[k]);

    // Reformation wave distance radiates downward from the aortic crown mouth
    const dCrown = Math.hypot((px - MOUTH[0]) * 0.9, (py - MOUTH[1]) * 0.9, (pz - MOUTH[2]) * 0.65);
    const waveDist = clamp(dCrown / 1.55 + (rng() - 0.5) * 0.08, 0, 1.15);
    const gain = (0.42 + 0.92 * shade + 0.34 * rim) * (0.68 + 0.62 * Math.pow(rng(), 1.15));

    fMeta.push(scale, kind, ao, rng(), waveDist, gain, shade, rim);
  }

  // Generate interior aortic tunnel flora for the 00:02 plunge shot!
  const tPos = [];
  const tBasis = [];
  const tMeta = [];
  const tRng = mulberry32(42);
  const tunnelCount = 360;
  for (let i = 0; i < tunnelCount; i++) {
    const u = i / tunnelCount;
    const z = MOUTH[2] - 0.08 - u * 1.15 + (tRng() - 0.5) * 0.06;
    const ang = tRng() * Math.PI * 2;
    const rad = 0.125 + 0.05 * tRng() + Math.pow(u, 2.2) * 0.26;
    const px = MOUTH[0] + Math.cos(ang) * rad;
    const py = MOUTH[1] + Math.sin(ang) * rad;
    const nIn = v3Norm([-Math.cos(ang), -Math.sin(ang), 0.28]);
    const basis = basisFromNormal(nIn, tRng() * Math.PI * 2);
    const scale = 0.062 * (0.72 + 0.65 * tRng());
    const kind = tRng() > 0.84 ? 4 : 0; // mostly deep crimson + occasional pale-blue highlight
    tPos.push(px, py, z);
    for (let k = 0; k < 9; k++) tBasis.push(basis[k]);
    tMeta.push(scale, kind, 0.85, tRng(), 0.0, 0.85 + 0.45 * tRng(), 0.78, 0.35);
  }

  return {
    coreMesh,
    vessels,
    flowers: {
      count: fMeta.length / 8,
      positions: new Float32Array(fPos),
      bases: new Float32Array(fBasis),
      meta: new Float32Array(fMeta),
    },
    tunnelFlowers: {
      count: tMeta.length / 8,
      positions: new Float32Array(tPos),
      bases: new Float32Array(tBasis),
      meta: new Float32Array(tMeta),
    },
  };
}
