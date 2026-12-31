#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vNormal;
in vec3 vWorldPos;
in float vLayer;
in float vSeed;
in float vOpen;

out vec4 fragColor;

uniform vec3 uCameraPos;
uniform float uBeat;
uniform float uCrownGlow;
uniform float uTime;

const vec3 KEY_DIR = normalize(vec3(-0.42, -0.55, 0.72));

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uCameraPos - vWorldPos);
  float u = vUv.x;
  float vv = vUv.y;
  float av = abs(vv);
  float v2 = vv * vv;

  // Two-sided silk shading
  float ld = dot(n, KEY_DIR);
  float lam = 0.34 + 0.44 * max(ld, 0.0) + 0.34 * max(-ld, 0.0);
  float fc = abs(dot(n, v));
  float fres = pow(1.0 - fc, 2.0);
  vec3 h = normalize(v + KEY_DIR);
  float spec = pow(abs(dot(n, h)), 28.0) * 0.65;

  // High-frequency iridescent silk ribbing (matches PAINTER SILK shader in flowers_grew.py!)
  float silk = 0.0;
  silk += 0.50 * (0.5 + 0.5 * sin(u * 29.0 + vv * 9.0 + vSeed)) * pow(0.5 + 0.5 * cos(vv * 22.0 + 2.1 * sin(u * 6.0 + vSeed)), 8.0);
  silk += 0.34 * (0.5 + 0.5 * sin(u * 49.0 + vv * 17.0 + vSeed * 1.4)) * pow(0.5 + 0.5 * cos(vv * 54.0 + 2.8 * sin(u * 11.0 + vSeed)), 10.0);

  // Bright luminous ice-cyan midrib & ruffled edges (signature macro look in 00:01!)
  float edge = smoothstep(0.72, 1.0, av);
  float mid = exp(-v2 * 48.0);
  float vein = pow(0.5 + 0.5 * cos(vv * 19.0 + sin(u * 9.0 + vSeed) * 0.5), 7.0) * (1.0 - edge);

  // Layer luminance gradient matching BLUM in flowers_grew.py
  float layerGain = mix(0.84, 1.24, vLayer);
  vec3 deepBlue = vec3(0.008, 0.026, 0.44) * mix(0.75, 1.08, vLayer);
  vec3 elecBlue = vec3(0.075, 0.34, 1.88) * layerGain;
  vec3 iceCyan  = vec3(0.62, 0.96, 2.15) * mix(0.88, 1.15, vLayer);

  float k1 = 0.12 + 0.48 * edge + 0.28 * u * u + 0.26 * vein + 0.30 * mid;
  float k2 = 0.62 * smoothstep(0.62, 1.0, u) * (0.35 + 0.65 * edge) + 0.32 * edge * edge + 0.18 * mid * (1.0 - u * 0.5);

  vec3 col = mix(deepBlue, elecBlue, clamp(k1, 0.0, 1.0));
  col = mix(col, iceCyan, clamp(k2, 0.0, 1.0));

  col = col * lam * 1.22 + elecBlue * fres * 0.56 + (elecBlue * 0.38 + vec3(0.28)) * spec;
  col += (elecBlue * 0.45 + iceCyan * 0.24) * silk * 0.52;

  // Inner cobalt velvet shadow right around the aortic mouth opening
  float innerGlow = 0.48 + 0.52 * smoothstep(0.0, 0.42, u);
  float pulse = 1.0 + 0.32 * uBeat;
  col *= innerGlow * pulse * uCrownGlow;

  // Subtle rim edge filament sparkle at extreme close-up
  float sharpEdge = smoothstep(0.92, 1.0, av);
  col += iceCyan * sharpEdge * (0.35 + 0.35 * u) * uCrownGlow;

  fragColor = vec4(col, 1.0);
}
