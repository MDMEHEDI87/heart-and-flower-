#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vColor;
in float vAlpha;

out vec4 fragColor;

void main() {
  float d2 = dot(vUv, vUv);
  if (d2 > 1.0) discard;
  float glow = exp(-d2 * 2.8);
  float a = glow * vAlpha;
  fragColor = vec4(vColor * a, a);
}
