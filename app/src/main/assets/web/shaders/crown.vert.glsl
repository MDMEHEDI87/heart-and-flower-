#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec2 aMeta; // layer (0..1), petalSeed

uniform mat4 uViewProj;
uniform float uTime;
uniform float uBreath;
uniform float uBeat;
uniform float uCrownOpen;  // 0.25 -> 1.0
uniform float uCrownScale; // 0.20..0.24
uniform float uCrownGlow;
uniform vec3 uCrownPos;

out vec2 vUv;
out vec3 vNormal;
out vec3 vWorldPos;
out float vLayer;
out float vSeed;
out float vOpen;

void main() {
  float layer = aMeta.x;
  float seed = aMeta.y;
  float op = clamp(uCrownOpen, 0.15, 1.0);

  // Organic breathing flare & gentle wave ripple across the 108 hero petals
  float breathFlare = 0.90 + 0.13 * uBreath + 0.05 * uBeat;
  float ripple = 0.032 * sin(uTime * 2.1 + seed * 3.0 + aUv.x * 5.0) * aUv.x;

  // Closed bud folds gracefully upward toward +Z; open crown curls outward & back
  float rLen = length(aPosition.xy);
  float openCurve = mix(0.32, 1.0, op) * breathFlare;
  vec3 lp = vec3(
    aPosition.x * openCurve + aNormal.x * ripple,
    aPosition.y * openCurve + aNormal.y * ripple,
    aPosition.z * mix(1.18, 0.96, op) + (1.0 - op) * 0.28 * rLen
  );

  // Subtle slow organic rotation sway
  float yaw = 0.06 * sin(uTime * 0.628318);
  float cy = cos(yaw);
  float sy = sin(yaw);
  lp.xy = vec2(cy * lp.x - sy * lp.y, sy * lp.x + cy * lp.y);

  vec3 wp = uCrownPos + lp * uCrownScale;
  vec3 wn = vec3(cy * aNormal.x - sy * aNormal.y, sy * aNormal.x + cy * aNormal.y, aNormal.z);

  vWorldPos = wp;
  vNormal = normalize(wn);
  vUv = aUv;
  vLayer = layer;
  vSeed = seed;
  vOpen = op;

  gl_Position = uViewProj * vec4(wp, 1.0);
}
