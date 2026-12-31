#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vNormal;
in vec3 vWorldPos;
in vec3 vLocalPos;
in float vKind;
in float vGain;
in float vShade;
in float vRim;
in float vBloom;
in float vFrontGlow;
in float vSeed;
in float vAo;

out vec4 fragColor;

uniform vec3 uCameraPos;
uniform float uBeat;
uniform float uBreath;
uniform float uGlobalFade;

const vec3 KEY_DIR = normalize(vec3(-0.50, -0.66, 0.60));

vec3 evalRamp(vec3 c0, vec3 c1, vec3 c2, float t) {
  float s = clamp(t, 0.0, 1.0) * 2.0;
  return (s < 1.0) ? mix(c0, c1, s) : mix(c1, c2, s - 1.0);
}

void main() {
  if (vBloom < 0.01) discard;

  vec3 n = normalize(vNormal);
  vec3 v = normalize(uCameraPos - vWorldPos);
  float u = vUv.x;
  float av = abs(vUv.y);
  float v2 = vUv.y * vUv.y;

  // Two-sided velvet petal lighting (matches flowers_grew.py ribbon())
  float ld = dot(n, KEY_DIR);
  float lam = 0.28 + 0.48 * max(ld, 0.0) + 0.36 * max(-ld, 0.0);
  float fc = abs(dot(n, v));
  float fres = pow(1.0 - fc, 2.0);
  vec3 h = normalize(v + KEY_DIR);
  float spec = pow(abs(dot(n, h)), 26.0) * 0.42;

  // Petal vein striations, midrib & bright edge curl
  float edge = smoothstep(0.68, 1.0, av);
  float vein = pow(0.5 + 0.5 * cos(vUv.y * 16.0 + sin(u * 8.0 + vSeed) * 0.4), 5.0) * (1.0 - edge);
  float mid = exp(-v2 * 42.0);
  float k1 = 0.14 + 0.46 * edge + 0.30 * u * u + 0.22 * vein + 0.18 * mid;
  float k2 = 0.55 * smoothstep(0.62, 1.0, u) * (0.35 + 0.65 * edge) + 0.25 * edge * edge;

  // Distinct anatomical palettes matching the reference video frames (00:00, 00:07–00:09)
  vec3 dp, lt, tp;
  if (vKind < 0.5) {
    // 0: Ventricles — rich velvety crimson / scarlet spider lilies
    dp = evalRamp(vec3(0.045, 0.000, 0.004), vec3(0.32, 0.002, 0.015), vec3(0.64, 0.035, 0.032), vShade);
    lt = evalRamp(vec3(0.11, 0.001, 0.006), vec3(0.92, 0.012, 0.038), vec3(1.52, 0.095, 0.088), vShade);
    tp = evalRamp(vec3(0.24, 0.003, 0.012), vec3(1.55, 0.032, 0.068), vec3(2.05, 0.30, 0.22), vShade);
  } else if (vKind < 1.5) {
    // 1: Pulmonary trunk / atria / vessels — royal purple, orchid & magenta clusters
    dp = evalRamp(vec3(0.048, 0.004, 0.062), vec3(0.22, 0.025, 0.28), vec3(0.45, 0.075, 0.52), vShade);
    lt = evalRamp(vec3(0.12, 0.016, 0.15), vec3(0.58, 0.10, 0.68), vec3(1.02, 0.28, 0.98), vShade);
    tp = evalRamp(vec3(0.22, 0.045, 0.28), vec3(0.95, 0.30, 0.96), vec3(1.42, 0.68, 1.38), vShade);
  } else if (vKind < 2.5) {
    // 2: Aortic neck collar — indigo-cobalt to luminous violet-blue
    dp = evalRamp(vec3(0.012, 0.008, 0.095), vec3(0.055, 0.038, 0.38), vec3(0.15, 0.11, 0.68), vShade);
    lt = evalRamp(vec3(0.035, 0.030, 0.25), vec3(0.18, 0.15, 0.88), vec3(0.45, 0.42, 1.28), vShade);
    tp = evalRamp(vec3(0.12, 0.10, 0.48), vec3(0.45, 0.38, 1.32), vec3(0.88, 0.82, 1.65), vShade);
  } else if (vKind < 3.5) {
    // 3: Coronary sulcus & septum seam — warm chartreuse-amber / golden florets
    dp = evalRamp(vec3(0.065, 0.038, 0.002), vec3(0.26, 0.18, 0.010), vec3(0.48, 0.34, 0.024), vShade);
    lt = evalRamp(vec3(0.16, 0.11, 0.008), vec3(0.76, 0.54, 0.045), vec3(1.22, 0.88, 0.12), vShade);
    tp = evalRamp(vec3(0.28, 0.20, 0.016), vec3(1.18, 0.88, 0.14), vec3(1.65, 1.28, 0.36), vShade);
  } else {
    // 4: Pale frosted silver-blue highlights inside the aortic tunnel (00:02)
    dp = vec3(0.08, 0.09, 0.18);
    lt = vec3(0.55, 0.68, 0.98);
    tp = vec3(1.18, 1.28, 1.55);
  }

  vec3 col = mix(dp, lt, k1);
  col = mix(col, tp, k2);
  col = col * lam * 1.28 + lt * fres * 0.46 + (lt * 0.36 + 0.18) * spec;

  // Rim violet-blue atmospheric bounce along silhouette
  col += vec3(0.08, 0.12, 0.72) * vRim * 0.38;

  // Subtle internal floral depth darkening (ambient occlusion inside cluster)
  float rLocal = length(vLocalPos);
  float innerAo = 0.24 + 0.76 * smoothstep(0.12, 1.05, rLocal);
  col *= vGain * innerAo * (0.72 + 0.32 * uBreath) * (0.94 + 0.18 * uBeat);

  // Electric-blue / bright magenta pulse along reformation blossoming wave front
  vec3 frontCol = mix(vec3(0.08, 0.36, 1.85), vec3(0.85, 0.22, 1.35), smoothstep(0.2, 0.8, vWorldPos.z));
  col += frontCol * vFrontGlow * 1.25;

  // Slight fade with distance in tunnel
  col *= vBloom;

  fragColor = vec4(col, 1.0);
}
