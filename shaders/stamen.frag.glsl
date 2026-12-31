#version 300 es
precision highp float;

in vec2 vUv;
in float vLayer;
in float vSeed;

out vec4 fragColor;

uniform float uBeat;
uniform float uCrownGlow;

void main() {
  float u = vUv.x;
  float edge = 1.0 - abs(vUv.y);
  float core = smoothstep(0.0, 0.55, edge);
  float bead = 0.65 + 0.35 * sin(u * 68.0 + vSeed * 4.0);

  vec3 baseCol = vec3(0.055, 0.28, 1.65);
  vec3 tipCol = vec3(0.45, 0.85, 2.20);
  vec3 col = mix(baseCol, tipCol, u * 0.85) * (0.72 + 0.48 * bead);
  col *= (1.0 + 0.34 * uBeat) * uCrownGlow;
  col += vec3(0.18, 0.42, 0.95) * pow(edge, 3.0) * 0.45 * uCrownGlow;

  float alpha = core * mix(0.95, 0.72, u);
  fragColor = vec4(col * alpha, alpha);
}
