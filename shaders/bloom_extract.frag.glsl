#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;
uniform float uThreshold;

void main() {
  vec3 c = texture(uScene, vUv).rgb;
  float m = max(c.r, max(c.g, c.b));
  float soft = clamp((m - uThreshold) / max(m, 0.0001), 0.0, 1.0);
  // Matches flowers_grew.py threshold & clamp(..., 6.0)
  fragColor = vec4(min(c * soft, vec3(6.0)), 1.0);
}
