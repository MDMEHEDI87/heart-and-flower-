/**
 * Non-looping one-shot cinematic journey matching the reference video pacing:
 *   0.00 - 0.28  Full majestic floral heart clearly visible from afar (aspect-ratio-fitted!)
 *   0.28 - 0.50  Slow graceful zoom in closer & closer toward the electric-blue crown
 *   0.50 - 0.60  Extreme macro close-up of the swirling 108-petal electric-blue crown
 *   0.60 - 0.74  Dive / jump straight into the crimson-lined aortic throat into darkness
 *   0.74 - 1.00  Settle smoothly inside the dark heart looking at the living, breathing
 *                electric-blue heart-flower — NO LOOP, NO JUMP.
 */

import { clamp, mix, smoothstep, makePchip, v3Add, v3Mix } from './math.js';
import { MOUTH, HEART_CENTER } from './heartGeometry.js';

const deg = (d) => (d * Math.PI) / 180;

// Smooth 60 BPM "lub-dub" cardiac contraction (exact formula from flowers_grew.py)
export function heartbeat(elapsedSec) {
  const ph = ((elapsedSec * 1.0) % 1 + 1) % 1;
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

// One-shot non-looping camera path: far full heart -> slow zoom in -> blue macro -> dive inside
const P_KEYS = [0.00, 0.16, 0.28, 0.40, 0.50, 0.60, 0.68, 0.76, 0.88, 1.00];
const RADIUS_LOG = makePchip(
  P_KEYS,
  [5.20, 4.95, 4.35, 2.35, 1.08, 0.84, 0.68, 1.56, 2.10, 2.12].map(Math.log)
);
const ELEV_SPLINE = makePchip(
  P_KEYS,
  [5.0, 5.5, 9.0, 34.0, 78.0, 87.5, 88.2, 82.0, 66.0, 62.0].map(deg)
);
const AZIM_SPLINE = makePchip(
  P_KEYS,
  [-6.5, -5.0, -7.5, 0.0, 8.0, 12.0, 14.0, 6.0, 0.0, 0.0].map(deg)
);

/**
 * Evaluates camera & animation state.
 * @param {number} progressRaw    Clamped 0..1 one-shot camera journey progress (never loops!)
 * @param {number} elapsedSec     Continuous clock (keeps breathing/heartbeat/particles alive)
 * @param {object} orbitOffset    Optional { yaw, pitch, zoom } from user drag
 * @param {number} exitProgress   0..1 seamless zoom-in transition when user taps the button
 * @param {number} aspect         Viewport width / height so the FULL heart fits on portrait phones!
 */
export function evaluateTimeline(
  progressRaw,
  elapsedSec,
  orbitOffset = { yaw: 0, pitch: 0, zoom: 1 },
  exitProgress = 0,
  aspect = 1.0
) {
  const p = clamp(progressRaw, 0, 1);
  const beat = heartbeat(elapsedSec);
  const breath = breathCurve(elapsedSec);

  // Target stays centered on the WHOLE heart (including tall blue crown!) for 0.00-0.28,
  // then smoothly lifts toward the electric-blue crown mouth during zoom-in (0.28-0.50).
  const focusCrownIn = smoothstep(0.28, 0.50, p);
  const plunge = smoothstep(0.56, 0.66, p) * (1.0 - smoothstep(0.71, 0.80, p));

  const heroTarget = [HEART_CENTER[0], HEART_CENTER[1], 0.28];
  const crownTarget = [MOUTH[0], MOUTH[1], MOUTH[2] + 0.05];
  const tunnelTarget = [MOUTH[0], MOUTH[1], MOUTH[2] - 0.80 * plunge];
  const restTarget = [MOUTH[0], MOUTH[1] + 0.05, MOUTH[2] + 0.02];

  let target = v3Mix(heroTarget, crownTarget, focusCrownIn);
  target = v3Mix(target, tunnelTarget, plunge * 0.72);
  target = v3Mix(target, restTarget, smoothstep(0.80, 1.0, p));

  // CRITICAL: fit full heart horizontally on tall portrait phones (aspect < 1.0)!
  // Smoothly release the portrait pullback once zooming into the blue crown macro & dive.
  const farFit = aspect < 1.0 ? clamp(0.76 / Math.max(aspect, 0.38), 1.0, 1.65) : 1.0;
  const wideWeight = 1.0 - smoothstep(0.26, 0.52, p);
  const aspectPullback = mix(1.0, farFit, wideWeight);

  // Gentle alive breathing camera sway while admiring full heart & when resting inside
  const heroFloat = (1.0 - smoothstep(0.26, 0.42, p)) * 0.045 * Math.sin(elapsedSec * 0.75);
  const settleAmt = smoothstep(0.86, 1.0, p);
  const idleDriftYaw = settleAmt * 0.055 * Math.sin(elapsedSec * 0.42);
  const idleDriftElev = settleAmt * 0.025 * Math.sin(elapsedSec * 0.31);
  const idleDriftRad = settleAmt * 0.04 * (breath - 0.5);

  const baseRadius =
    Math.exp(RADIUS_LOG(p)) * aspectPullback * clamp(orbitOffset.zoom, 0.65, 1.50);

  // On button click, gracefully dive straight into the glowing blue flower core!
  const exitEase = exitProgress * exitProgress * (3 - 2 * exitProgress);
  const radius = mix(baseRadius + idleDriftRad, 0.24, exitEase);
  const elev = clamp(ELEV_SPLINE(p) + orbitOffset.pitch + idleDriftElev, deg(-28), deg(89.0));
  const azim = AZIM_SPLINE(p) + orbitOffset.yaw + heroFloat + idleDriftYaw;

  const cosE = Math.cos(elev);
  const eyeOffset = [
    Math.sin(azim) * cosE * radius,
    -Math.cos(azim) * cosE * radius,
    Math.sin(elev) * radius,
  ];
  const eye = v3Add(target, eyeOffset);
  const up = [0, Math.sin(elev) * 0.85, Math.max(0.05, Math.cos(elev))];

  // Full floral heart stays vividly visible from 0.00 through zoom-in until we dive inside (0.60-0.72)
  const globalFade = 1.0 - smoothstep(0.60, 0.72, p);

  // Tunnel crimson flora surrounds the viewer during the jump/dive inside (0.52-0.76)
  const tunnelAlpha = smoothstep(0.52, 0.60, p) * (1.0 - smoothstep(0.71, 0.80, p));

  // Core heart shell stays rich beneath the flowers and fades cleanly once inside
  const coreVisibility = 1.0 - smoothstep(0.62, 0.73, p);

  const bloomFront = 1.48;

  // Bold, radiant electric-blue crown right from the opening wide shot (0.265)!
  let crownOpen = 0.88 + 0.12 * breath;
  let crownScale = 0.265;
  let crownGlow = 1.08 + 0.12 * beat;

  if (p >= 0.58 && p < 0.72) {
    // Shrinks gracefully into the glowing blue heart ring portal as we jump inside
    const u = smoothstep(0.58, 0.70, p);
    crownOpen = mix(0.95, 0.28, u);
    crownScale = mix(0.265, 0.122, u);
    crownGlow = mix(1.12, 1.52, u);
  } else if (p >= 0.72) {
    // Blossoms radiantly open inside the dark heart chamber forever
    const u = smoothstep(0.72, 0.88, p);
    crownOpen = mix(0.28, 0.92 + 0.08 * breath, u);
    crownScale = mix(0.122, 0.242, u);
    crownGlow = mix(1.52, 1.26 + 0.16 * beat, u);
  }

  crownGlow += exitEase * 1.4;

  const voidBlend = smoothstep(0.60, 0.74, p);
  const heartGlow = 1.0 - smoothstep(0.46, 0.64, p);
  const soloBlue = smoothstep(0.66, 0.78, p);

  return {
    t: (elapsedSec * 0.1) % 1.0,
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
    bloomTight: mix(0.36, 0.28 + 0.25 * exitEase, voidBlend),
    bloomWide: mix(0.48, 0.40 + 0.35 * exitEase, voidBlend),
  };
}
