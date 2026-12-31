/**
 * Procedural spider-lily & electric-blue crown meshes ported faithfully
 * from flowers_grew.py: floret(), lily(), stamen(), and crown().
 */

import { mulberry32, gaussian, mix, smoothstep, v3Cross, v3Norm } from './math.js';

const UP = [0, 0, 1];

function floretFrame(k) {
  const a = (k * Math.PI) / 3 + 0.26;
  const out = [Math.cos(a), Math.sin(a), 0];
  const axis = v3Norm([out[0] * 0.90, out[1] * 0.90, 0.44]);
  const side = v3Norm(v3Cross(UP, axis));
  const top = v3Cross(axis, side);
  return { axis, side, top };
}

/**
 * Generates the instanced surface spider-lily petal cluster mesh.
 * 6 florets × 3 recurved petals = 18 curled, cupped 3D ribbon petals per cluster.
 * Vertex attributes:
 *   pos (vec3), norm (vec3), uv (vec2: u length 0..1, v width -1..1), pSeed (float)
 */
export function buildSurfaceLilyMesh() {
  const rng = mulberry32(501);
  const positions = [];
  const normals = [];
  const uvs = [];
  const seeds = [];
  const indices = [];

  const segU = 4;
  const segV = 1; // 2 verts across (left edge, right edge) — ~3.5x lighter for mobile GPUs

  for (let k = 0; k < 6; k++) {
    const { axis, side, top } = floretFrame(k);
    for (let p = 0; p < 3; p++) {
      const pSeed = rng() * 6.28318;
      const b = p * ((Math.PI * 2) / 3) + 0.30 * (k % 2) + 0.20 * gaussian(rng);
      const aw = [
        Math.cos(b) * side[0] + Math.sin(b) * top[0],
        Math.cos(b) * side[1] + Math.sin(b) * top[1],
        Math.cos(b) * side[2] + Math.sin(b) * top[2],
      ];
      const len = 1.50 + 0.22 * gaussian(rng);
      const curlMax = 2.55 + 0.38 * gaussian(rng);
      const widthMax = 0.25 + 0.04 * rng();

      // Integrate centerline curve exactly like flowers_grew.py lily()
      const spine = [];
      let cx = axis[0] * 0.16;
      let cy = axis[1] * 0.16;
      let cz = axis[2] * 0.16;
      const ds = len / segU;

      for (let i = 0; i <= segU; i++) {
        const u = i / segU;
        const turn = curlMax * Math.pow(u, 1.08);
        const ct = Math.cos(turn);
        const st = Math.sin(turn);
        const al = [
          axis[0] * ct + aw[0] * st,
          axis[1] * ct + aw[1] * st,
          axis[2] * ct + aw[2] * st,
        ];
        const fn = [
          axis[0] * st - aw[0] * ct,
          axis[1] * st - aw[1] * ct,
          axis[2] * st - aw[2] * ct,
        ];
        const sw = v3Cross(al, fn);
        spine.push({ p: [cx, cy, cz], n: fn, s: sw, u });
        cx += al[0] * ds;
        cy += al[1] * ds;
        cz += al[2] * ds;
      }

      const base = positions.length / 3;
      for (let i = 0; i <= segU; i++) {
        const { p: sp, n, s, u } = spine[i];
        const wProfile = Math.pow(Math.sin(Math.PI * (0.05 + 0.93 * u)), 0.72) * widthMax;
        for (let j = 0; j <= segV; j++) {
          const v = (j / segV) * 2 - 1; // -1, 0, +1
          const v2 = v * v;
          const ruffle =
            (0.055 * Math.sin(u * 19.0 + pSeed) + 0.025 * Math.sin(u * 35.0 + pSeed * 1.9)) *
            v2 * smoothstep(0.08, 0.35, u);
          const cup = 0.08 * wProfile * (v2 - 0.5);
          const disp = ruffle + cup;
          positions.push(
            sp[0] + s[0] * (v * wProfile) + n[0] * disp,
            sp[1] + s[1] * (v * wProfile) + n[1] * disp,
            sp[2] + s[2] * (v * wProfile) + n[2] * disp
          );
          const nn = v3Norm([
            n[0] - s[0] * (0.45 * v),
            n[1] - s[1] * (0.45 * v),
            n[2] - s[2] * (0.45 * v),
          ]);
          normals.push(nn[0], nn[1], nn[2]);
          uvs.push(u, v);
          seeds.push(pSeed);
        }
      }

      const stride = segV + 1;
      for (let i = 0; i < segU; i++) {
        for (let j = 0; j < segV; j++) {
          const a = base + i * stride + j;
          const b = a + 1;
          const c = a + stride;
          const d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    seeds: new Float32Array(seeds),
    indices: new Uint32Array(indices),
  };
}

/**
 * Generates instanced delicate stamen filaments + golden tip beads for surface spider lilies.
 * 6 florets × 2 radiating stamens = 12 graceful filaments per flower cluster.
 */
export function buildSurfaceStamenMesh() {
  const rng = mulberry32(771);
  const positions = [];
  const uvs = []; // (u along filament 0..1, side -1..1)
  const flags = []; // 0 = filament, 1 = golden anther tip
  const indices = [];

  const segU = 3;

  for (let k = 0; k < 6; k++) {
    const { axis, side, top } = floretFrame(k);
    for (let j = 0; j < 1; j++) {
      const b = j * Math.PI + 0.55 + gaussian(rng) * 0.3;
      const aw = [
        Math.cos(b) * side[0] + Math.sin(b) * top[0],
        Math.cos(b) * side[1] + Math.sin(b) * top[1],
        Math.cos(b) * side[2] + Math.sin(b) * top[2],
      ];
      const len = 1.65 + 0.28 * rng();
      const base = positions.length / 3;
      const hw = 0.028;

      for (let i = 0; i <= segU; i++) {
        const u = i / segU;
        const px = axis[0] * 0.18 + len * (axis[0] * (0.86 * u - 0.10 * u * u) + aw[0] * 0.22 * Math.sin(1.9 * u));
        const py = axis[1] * 0.18 + len * (axis[1] * (0.86 * u - 0.10 * u * u) + aw[1] * 0.22 * Math.sin(1.9 * u));
        const pz = axis[2] * 0.18 + len * (axis[2] * (0.86 * u - 0.10 * u * u) + aw[2] * 0.22 * Math.sin(1.9 * u) + 0.62 * Math.pow(u, 2.2));
        const w = hw * (1 - 0.35 * u);
        positions.push(
          px - side[0] * w, py - side[1] * w, pz - side[2] * w,
          px + side[0] * w, py + side[1] * w, pz + side[2] * w
        );
        uvs.push(u, -1, u, 1);
        flags.push(0, 0);
        if (i < segU) {
          const v0 = base + i * 2;
          indices.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
        }
      }

      // Cross-quad golden anther tip at filament end
      const tipX = axis[0] * 0.18 + len * (axis[0] * 0.76 + aw[0] * 0.22 * Math.sin(1.9));
      const tipY = axis[1] * 0.18 + len * (axis[1] * 0.76 + aw[1] * 0.22 * Math.sin(1.9));
      const tipZ = axis[2] * 0.18 + len * (axis[2] * 0.76 + aw[2] * 0.22 * Math.sin(1.9) + 0.62);
      const rA = 0.064;
      const tb = positions.length / 3;
      positions.push(
        tipX - side[0] * rA, tipY - side[1] * rA, tipZ - side[2] * rA,
        tipX + side[0] * rA, tipY + side[1] * rA, tipZ + side[2] * rA,
        tipX - top[0] * rA, tipY - top[1] * rA, tipZ + rA * 0.8,
        tipX + top[0] * rA, tipY + top[1] * rA, tipZ + rA * 0.8
      );
      uvs.push(-1, -1, 1, -1, -1, 1, 1, 1);
      flags.push(1, 1, 1, 1);
      indices.push(tb, tb + 1, tb + 2, tb + 1, tb + 3, tb + 2);
    }
  }

  return {
    positions: new Float32Array(positions),
    uvs: new Float32Array(uvs),
    flags: new Float32Array(flags),
    indices: new Uint32Array(indices),
  };
}

/**
 * Generates the ultra-detailed Hero Electric-Blue Crown Flower
 * matching flowers_grew.py crown(layer, ring, op) verbatim:
 *   3 concentric rings × 36 ruffled recurved petals = 108 hero petals
 *   3 concentric rings × 36 towering filaments + golden T-shaped anthers = 108 hero stamens
 */
export function buildBlueCrownMeshes() {
  const petalSpecs = [
    { a0: 62, tn: 3.35, ln: 1.62, wd: 0.116, ring: 0.50, phase: 0.0, e0: 30, e1: 78 },
    { a0: 74, tn: 3.05, ln: 1.72, wd: 0.106, ring: 0.44, phase: 0.5, e0: 46, e1: 82 },
    { a0: 84, tn: 2.55, ln: 1.62, wd: 0.094, ring: 0.37, phase: 0.25, e0: 62, e1: 86 },
  ];

  const pPos = [];
  const pNorm = [];
  const pUV = [];     // (u, v)
  const pMeta = [];   // (layer/2, pSeed)
  const pIdx = [];

  const sPts = [];    // stamen ribbon verts
  const sUV = [];     // (u, side)
  const sMeta = [];   // (layer/2, sSeed)
  const sIdx = [];

  const aCenter = []; // anther positions (108 × 3)
  const aTang = [];   // anther T-bar direction (108 × 3)
  const aMeta = [];   // (layer/2, seed)

  const segU = 18;
  const segV = 4;
  const segS = 14;

  for (let layer = 0; layer < 3; layer++) {
    const sp = petalSpecs[layer];
    const rng = mulberry32(170 + layer * 13);

    for (let i = 0; i < 36; i++) {
      const a = ((i + sp.phase + 0.22 * gaussian(rng)) * Math.PI) / 18;
      const out = [Math.cos(a), Math.sin(a), 0];
      const sd = [-Math.sin(a), Math.cos(a), 0];
      const L = sp.ln * (0.86 + 0.26 * rng());
      const aStart = (sp.a0 + 5.0 * gaussian(rng)) * (Math.PI / 180);
      const turnTotal = sp.tn * (0.88 + 0.22 * rng());
      const latBow = 0.16 * gaussian(rng) * L * 0.5;
      const wdBase = sp.wd * (0.86 + 0.28 * rng());
      const pSeed = rng() * 6.28318;

      // Integrate 2D spiral profile in (r, z)
      const spine = [];
      let r = sp.ring;
      let z = 0;
      const du = L / segU;
      for (let k = 0; k <= segU; k++) {
        const u = k / segU;
        const al = aStart - turnTotal * Math.pow(u, 1.55);
        const b = latBow * Math.sin(Math.PI * u * 0.9);
        const c = [
          out[0] * r + sd[0] * b,
          out[1] * r + sd[1] * b,
          z,
        ];
        // Tangent in (r, z) plane
        const tang = [out[0] * Math.cos(al), out[1] * Math.cos(al), Math.sin(al)];
        const fn = v3Norm(v3Cross(tang, sd));
        const wProfile = wdBase * Math.pow(Math.sin(Math.PI * (0.07 + 0.92 * u)), 0.70);
        spine.push({ c, fn, sd, wProfile, u });
        r += Math.cos(al) * du;
        z += Math.sin(al) * du;
      }

      const base = pPos.length / 3;
      for (let k = 0; k <= segU; k++) {
        const { c, fn, wProfile, u } = spine[k];
        for (let j = 0; j <= segV; j++) {
          const v = (j / segV) * 2 - 1;
          const v2 = v * v;
          const ph = u * 30.0 + pSeed + (v > 0 ? 1.3 : 0.0);
          const ruffle =
            (0.026 * Math.sin(ph) + 0.014 * Math.sin(ph * 2.3 + 1.0)) *
            v2 * Math.abs(v) * smoothstep(0.05, 0.30, u);
          const cup = 0.28 * wProfile * (v2 - 0.5);
          const disp = ruffle + cup;
          pPos.push(
            c[0] + sd[0] * (v * wProfile) + fn[0] * disp,
            c[1] + sd[1] * (v * wProfile) + fn[1] * disp,
            c[2] + sd[2] * (v * wProfile) + fn[2] * disp
          );
          const tilt = (0.052 * Math.cos(ph) * v2 + 0.6 * v) * 0.85;
          const nn = v3Norm([
            fn[0] - sd[0] * tilt,
            fn[1] - sd[1] * tilt,
            fn[2] - sd[2] * tilt,
          ]);
          pNorm.push(nn[0], nn[1], nn[2]);
          pUV.push(u, v);
          pMeta.push(layer / 2, pSeed);
        }
      }

      const stride = segV + 1;
      for (let k = 0; k < segU; k++) {
        for (let j = 0; j < segV; j++) {
          const v0 = base + k * stride + j;
          const v1 = v0 + 1;
          const v2 = v0 + stride;
          const v3 = v2 + 1;
          pIdx.push(v0, v1, v2, v1, v3, v2);
        }
      }

      // Matching towering electric-blue stamen filament (exact flowers_grew.py ratios)
      const sa = a + 0.05 * gaussian(rng);
      const sOut = [Math.cos(sa), Math.sin(sa), 0];
      const sSide = [-Math.sin(sa), Math.cos(sa), 0];
      const sLen = 2.15 + 0.78 * rng();
      const e0 = (sp.e0 + 7 * gaussian(rng)) * (Math.PI / 180);
      const e1 = (sp.e1 + 6 * gaussian(rng)) * (Math.PI / 180);
      const sSeed = rng() * 6.28318;
      let sr = sp.ring * 0.96;
      let sz = 0;
      const ds = sLen / segS;
      const sBase = sPts.length / 3;
      let lastX = 0, lastY = 0, lastZ = 0;

      for (let k = 0; k <= segS; k++) {
        const u = k / segS;
        const al = e0 + (e1 - e0) * Math.pow(u, 1.15);
        const px = sOut[0] * sr;
        const py = sOut[1] * sr;
        const pz = sz;
        lastX = px; lastY = py; lastZ = pz;
        const hw = 0.025 * (1 - 0.32 * u);
        sPts.push(
          px - sSide[0] * hw, py - sSide[1] * hw, pz,
          px + sSide[0] * hw, py + sSide[1] * hw, pz
        );
        sUV.push(u, -1, u, 1);
        sMeta.push(layer / 2, sSeed, layer / 2, sSeed);
        if (k < segS) {
          const v0 = sBase + k * 2;
          sIdx.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
        }
        sr += Math.cos(al) * ds;
        sz += Math.sin(al) * ds;
      }

      aCenter.push(lastX, lastY, lastZ);
      aTang.push(sSide[0], sSide[1], 0);
      aMeta.push(layer / 2, sSeed);
    }
  }

  return {
    petals: {
      positions: new Float32Array(pPos),
      normals: new Float32Array(pNorm),
      uvs: new Float32Array(pUV),
      meta: new Float32Array(pMeta),
      indices: new Uint32Array(pIdx),
    },
    stamens: {
      positions: new Float32Array(sPts),
      uvs: new Float32Array(sUV),
      meta: new Float32Array(sMeta),
      indices: new Uint32Array(sIdx),
    },
    anthers: {
      count: aCenter.length / 3,
      centers: new Float32Array(aCenter),
      tangents: new Float32Array(aTang),
      meta: new Float32Array(aMeta),
    },
  };
}

/**
 * Generates drifting atmospheric crimson/magenta/electric-blue bokeh particles
 * (matches dust() in flowers_grew.py).
 */
export function buildParticlesData(count = 900) {
  const rng = mulberry32(33);
  const pos = new Float32Array(count * 3);
  const attr = new Float32Array(count * 4); // (size, phase, colorMix, brightness)
  const mode = new Float32Array(count); // 0 = outer orbit, 1 = tunnel void

  for (let i = 0; i < count; i++) {
    const isVoid = i >= count * 0.65;
    const ang = rng() * Math.PI * 2;
    const r = isVoid ? 0.65 + 3.2 * Math.pow(rng(), 1.15) : 0.95 + 2.6 * Math.pow(rng(), 0.82);
    const z = isVoid ? -2.2 + rng() * 5.2 : -1.55 + rng() * 3.4;
    pos[i * 3] = Math.cos(ang) * r;
    pos[i * 3 + 1] = Math.sin(ang) * r;
    pos[i * 3 + 2] = z;

    const size = isVoid ? 0.018 + 0.032 * rng() : 0.014 + 0.036 * Math.pow(rng(), 1.8);
    const phase = rng();
    const colorMix = rng(); // <0.55 crimson/rose, >=0.55 electric-blue/violet
    const bright = 0.25 + 0.95 * Math.pow(rng(), 1.6);
    attr[i * 4] = size;
    attr[i * 4 + 1] = phase;
    attr[i * 4 + 2] = colorMix;
    attr[i * 4 + 3] = bright;
    mode[i] = isVoid ? 1.0 : 0.0;
  }

  return { count, positions: pos, attributes: attr, mode };
}
