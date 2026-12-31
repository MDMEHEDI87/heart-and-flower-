#version 300 es
precision highp float;

in vec2 vUv;
in float vSeed;

out vec4 fragColor;

uniform float uBeat;
uniform float uCrownGlow;

void main() {
  float rx = vUv.x * 1.15;
  float ry = vUv.y * 1.85;
  float d2 = rx * rx + ry * ry;
  if (d2 > 1.0) discard;

  float core = exp(-d2 * 4.2);
  float halo = exp(-d2 * 1.8) * 0.65;
  float pulse = 0.90 + 0.35 * uBeat + 0.10 * sin(vSeed * 7.0);

  // Warm glowing golden-amber matching flowers_grew.py anther color (1.75, 0.86, 0.20)
  vec3 col = mix(vec3(1.85, 0.82, 0.16), vec3(2.55, 1.95, 1.05), core);
  float a = (core + halo) * uCrownGlow;
  fragColor = vec4(col * a * pulse, a);
}
