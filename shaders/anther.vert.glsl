#version 300 es
precision highp float;

// Unit billboard quad corner (-1..1)
layout(location = 0) in vec2 aCorner;

// Per-instance anther data (108 crown anthers)
layout(location = 1) in vec3 iCenter;
layout(location = 2) in vec3 iTangent;
layout(location = 3) in vec2 iMeta; // layer, seed

uniform mat4 uViewProj;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTime;
uniform float uBreath;
uniform float uCrownOpen;
uniform float uCrownScale;
uniform vec3 uCrownPos;

out vec2 vUv;
out float vSeed;

void main() {
  float op = clamp(uCrownOpen, 0.15, 1.0);
  float flare = mix(0.25, 1.0, op) * (0.94 + 0.08 * uBreath);
  float sway = 0.045 * sin(uTime * 1.9 + iMeta.y * 2.1 + 2.4);

  vec3 lp = vec3(
    iCenter.x * flare + sway,
    iCenter.y * flare + sway * 0.7,
    iCenter.z * mix(0.55, 1.0, op)
  );
  float yaw = 0.06 * sin(uTime * 0.628318);
  float cy = cos(yaw);
  float sy = sin(yaw);
  lp.xy = vec2(cy * lp.x - sy * lp.y, sy * lp.x + cy * lp.y);

  vec3 worldCenter = uCrownPos + lp * uCrownScale;
  float r = (0.0155 + 0.004 * iMeta.x) * (0.65 + 0.35 * op);
  vec3 wp = worldCenter + (uCamRight * aCorner.x * 1.45 + uCamUp * aCorner.y * 0.85) * r;

  vUv = aCorner;
  vSeed = iMeta.y;
  gl_Position = uViewProj * vec4(wp, 1.0);
}
