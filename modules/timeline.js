/**
 * Non-looping one-shot cinematic journey ported from flowers_grew.py:
 *   0.00 - 0.14  Establishing full anatomical floral heart (breathing + lub-dub)
 *   0.14 - 0.34  Graceful rise & extreme macro close-up of the electric-blue crown
 *   0.34 - 0.56  Plunge down the crimson-lined aortic throat into deep darkness
 *   0.56 - 0.78  A glowing cyan-blue heart ring blooms into the solitary luminous flower
 *   0.78 - 1.00  Camera settles smoothly inside the dark heart chamber looking at the
 *                living, breathing electric-blue heart-flower — NO LOOP, NO JUMP.
 *
 * After progress hits 1.0, `elapsedSec` keeps advancing continuously so the heartbeat,
 * petal breathing, filament sway, cobalt aura, and drifting bokeh particles stay alive
 * seamlessly forever until the user taps the revealed button.
 */

import { clamp, mix, smoothstep, makePchip, v3Add, v3Mix } from './math.js';
import { MOUTH, HEART_CENTER } from './heartGeometry.js';

const deg = (d) => (d * Math.PI) / 180;

// Smooth 60 BPM "lub-dub" cardiac contraction (exact formula from flowers_grew.py)
export function heartbeat(elapsedSec) {
  const ph = ((elapsedSec * 1.0) % 1 + 1) % 1; // 60 BPM
  const g = (c, w) => {
    let s = 0;
    for (let k = -1; k <= 1; k++) {
      const d = (ph - c + k) / w;
      s += Math.exp(-d * d);
    }
    return s;
  };
  return g(0.12, 0.075) + 0.50 * g(0.36, 0.075);
}

// Slow organic breath curve (~3.4 s per breath cycle)
export function breathCurve(elapsedSec) {
  const x = Math.cos((2 * Math.PI * elapsedSec) / 3.4);
  return 0.5 + 0.5 * (x + 0.12 * (1 - x * x));
}

// One-shot non-looping camera path ending peacefully inside the heart looking at the blue bloom
const P_KEYS = [0.00, 0.10, 0.24, 0.34, 0.44, 0.54, 0.66, 0.78, 0.90, 1.00];
const RADIUS_LOG = makePchip(
  P_KEYS,
  [4.05, 3.60, 1.35, 0.90, 0.72, 1.52, 2.05, 2.22, 2.15, 2.12].map(Math.log)
);
const ELEV_SPLINE = makePchip(
  P_KEYS,
  [5.5, 16.0, 72.0, 87.5, 88.2, 86.5, 82.0, 72.0, 64.0, 62.0].map(deg)
);
const AZIM_SPLINE = makePchip(
  P_KEYS,
  [-6.5, -9.0, 4.0, 11.0, 14.0, 10.0, 4.0, 0.0, 0.0, 0.0].map(deg)
);

/**
 * Evaluates camera & animation state.
 * @param {number} progress       Clamped 0..1 one-shot camera journey progress (never loops!)
 * @param {number} elapsedSec     Continuous clock (keeps breathing/heartbeat/particles alive)
 * @param {object} orbitOffset    Optional { yaw, pitch, zoom } from user drag
 * @param {number} exitProgress   0..1 seamless zoom-in transition when user taps the button
 */
export function evaluateTimeline(
  progressRaw,
  elapsedSec,
  orbitOffset = { yaw: 0, pitch: 0, zoom: 1 },
  exitProgress = 0
) {
  const p = clamp(progressRaw, 0, 1);
  const beat = heartbeat(elapsedSec);
  const breath = breathCurve(elapsedSec);

  // Camera target moves smoothly from full heart center -> electric-blue crown -> inside chamber
  const focusCrownIn = smoothstep(0.08, 0.25, p);
  const plunge = smoothstep(0.32, 0.44, p) * (1.0 - smoothstep(0.50, 0.64, p));

  const heroTarget = [HEART_CENTER[0], HEART_CENTER[1], 0.16];
  const crownTarget = [MOUTH[0], MOUTH[1], MOUTH[2] + 0.04];
  const tunnelTarget = [MOUTH[0], MOUTH[1], MOUTH[2] - 0.80 * plunge];
  // Final resting target gently shifts slightly upward so the button sits cleanly beneath the flower
  const restTarget = [MOUTH[0], MOUTH[1] + 0.05, MOUTH[2] + 0.02];

  let target = v3Mix(heroTarget, crownTarget, focusCrownIn);
  target = v3Mix(target, tunnelTarget, plunge * 0.72);
  target = v3Mix(target, restTarget, smoothstep(0.76, 1.0, p));

  const baseRadius = Math.exp(RADIUS_LOG(p)) * clamp(orbitOffset.zoom, 0.65, 1.50);
  // Subtle alive breathing camera sway once settled inside the heart — never jumps!
  const settleAmt = smoothstep(0.84, 1.0, p);
  const idleDriftYaw = settleAmt * 0.055 * Math.sin(elapsedSec * 0.42);
  const idleDriftElev = settleAmt * 0.025 * Math.sin(elapsedSec * 0.31);
  const idleDriftRad = settleAmt * 0.04 * (breath - 0.5);

  // On button click, gracefully dive straight into the glowing blue flower core!
  const exitEase = exitProgress * exitProgress * (3 - 2 * exitProgress);
  const radius = mix(baseRadius + idleDriftRad, 0.24, exitEase);
  const elev = clamp(ELEV_SPLINE(p) + orbitOffset.pitch + idleDriftElev, deg(-28), deg(89.0));
  const azim = AZIM_SPLINE(p) + orbitOffset.yaw + idleDriftYaw;

  const cosE = Math.cos(elev);
  const eyeOffset = [
    Math.sin(azim) * cosE * radius,
    -Math.cos(azim) * cosE * radius,
    Math.sin(elev) * radius,
  ];
  const eye = v3Add(target, eyeOffset);
  const up = [0, Math.sin(elev) * 0.85, Math.max(0.05, Math.cos(elev))];

  // Outer floral heart fades away cleanly as we plunge inside (0.36..0.52) and STAYS faded
  // so we remain intimately inside the dark heart chamber looking at the glowing blue heart!
  const globalFade = 1.0 - smoothstep(0.36, 0.52, p);

  // Tunnel crimson flora surrounds the viewer during the plunge (0.28..0.56)
  const tunnelAlpha = smoothstep(0.28, 0.36, p) * (1.0 - smoothstep(0.49, 0.62, p));

  // Core heart shell fades away cleanly once inside the heart
  const coreVisibility = 1.0 - smoothstep(0.38, 0.53, p);

  // Flowers remain full while visible on the outside
  const bloomFront = 1.48;

  // Hero electric-blue crown closes down into the tiny glowing ring portal (0.44..0.56),
  // then blossoms radiantly open inside the dark void (0.56..0.82), pulsing alive forever!
  let crownOpen = 0.88 + 0.12 * breath;
  let crownScale = 0.225;
  let crownGlow = 1.0;

  if (p >= 0.36 && p < 0.54) {
    const u = smoothstep(0.36, 0.52, p);
    crownOpen = mix(0.95, 0.26, u);
    crownScale = mix(0.225, 0.118, u);
    crownGlow = mix(1.05, 1.50, u);
  } else if (p >= 0.54) {
    const u = smoothstep(0.54, 0.78, p);
    crownOpen = mix(0.26, 0.92 + 0.08 * breath, u);
    crownScale = mix(0.118, 0.238, u);
    crownGlow = mix(1.50, 1.24 + 0.16 * beat, u);
  }

  // Exit bloom intensifies into a soft luminous cobalt flash as we enter the second page
  crownGlow += exitEase * 1.4;

  const voidBlend = smoothstep(0.36, 0.54, p);
  const heartGlow = 1.0 - smoothstep(0.22, 0.42, p);
  const soloBlue = smoothstep(0.46, 0.62, p);

  return {
    t: (elapsedSec * 0.1) % 1.0, // continuous slow particle drift without jumps!
    beat,
    breath,
    eye,
    target,
    up,
    fovDeg: mix(mix(40.0, 46.0, plunge), 54.0, exitEase),
    globalFade: clamp(globalFade, 0, 1),
    tunnelAlpha: clamp(tunnelAlpha, 0, 1),
    coreVisibility: clamp(coreVisibility, 0, 1),
    bloomFront,
    crownOpen,
    crownGlow,
    crownScale,
    voidBlend,
    heartGlow: clamp(heartGlow, 0, 1),
    soloBlue,
    bloomTight: mix(0.34, 0.28 + 0.25 * exitEase, voidBlend),
    bloomWide: mix(0.46, 0.40 + 0.35 * exitEase, voidBlend),
  };
}
