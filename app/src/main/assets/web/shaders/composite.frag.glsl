#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;
uniform sampler2D uBloomTight;
uniform sampler2D uBloomWide;
uniform float uGainTight;
uniform float uGainWide;
uniform float uExposure;
uniform float uTime;

// Hash grain matching flowers_grew.py finish() anti-banding dither
float hashNoise(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031 + uTime * 0.17);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z) - 0.5;
}

void main() {
  vec3 base = texture(uScene, vUv).rgb;
  vec3 b1 = texture(uBloomTight, vUv).rgb;
  vec3 b2 = texture(uBloomWide, vUv).rgb;

  // Radial cinematic vignette (matches finish() in flowers_grew.py)
  vec2 d = vUv - 0.5;
  float vig = 1.0 - 0.52 * dot(d, d);

  vec3 v = (base + b1 * uGainTight + b2 * uGainWide) * uExposure * vig;
  float mx = max(v.r, max(v.g, v.b));
  float m = 1.0 / (1.0 + 0.30 * mx);
  float extra = (mx > 1.6) ? (mx - 1.6) * 0.06 : 0.0;

  // Exact flowers_grew.py filmic tone curve + sRGB gamma + subtle film grain
  vec3 q = max(v * m + extra, vec3(0.0));
  q = pow(q, vec3(1.0 / 2.15));
  q = q * q * 1.10 * 0.62 + q * 0.38;
  q += hashNoise(gl_FragCoord.xy) * 0.010;

  fragColor = vec4(clamp(q, 0.0, 1.0), 1.0);
}
