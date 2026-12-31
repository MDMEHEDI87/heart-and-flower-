#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec2 uDirection; // (dx/w, 0) or (0, dy/h)

void main() {
  // 9-tap separable Gaussian kernel
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  sum += texture(uTex, vUv + uDirection * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv - uDirection * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv + uDirection * 3.230769).rgb * 0.070270;
  sum += texture(uTex, vUv - uDirection * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}
