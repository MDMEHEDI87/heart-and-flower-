#version 300 es
precision highp float;

in vec2 vUv;
in float vFlag;
in float vKind;
in float vGain;
in float vAlpha;

out vec4 fragColor;

uniform float uBeat;

void main() {
  if (vAlpha < 0.02) discard;

  vec3 col;
  float a;
  if (vFlag > 0.5) {
    // Glowing warm golden-amber pollen anther bead
    float d2 = dot(vUv, vUv);
    if (d2 > 1.0) discard;
    a = exp(-d2 * 3.0) * vAlpha * 0.85;
    col = mix(vec3(1.65, 0.78, 0.16), vec3(2.2, 1.5, 0.6), exp(-d2 * 5.0));
  } else {
    float u = vUv.x;
    float core = 1.0 - abs(vUv.y);
    a = core * vAlpha * 0.75;
    if (vKind < 0.5) {
      col = mix(vec3(0.65, 0.02, 0.04), vec3(1.45, 0.25, 0.18), u);
    } else if (vKind < 1.5) {
      col = mix(vec3(0.45, 0.10, 0.62), vec3(1.05, 0.45, 1.15), u);
    } else if (vKind < 2.5) {
      col = mix(vec3(0.10, 0.20, 0.95), vec3(0.50, 0.78, 1.45), u);
    } else {
      col = mix(vec3(0.75, 0.56, 0.06), vec3(1.45, 1.15, 0.28), u);
    }
  }
  col *= vGain * (0.82 + 0.30 * uBeat);
  fragColor = vec4(col * a, a);
}
