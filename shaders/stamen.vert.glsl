#version 300 es
precision highp float;

// Stamen ribbon attributes
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aUv;      // (u along filament 0..1, side -1..1)
layout(location = 2) in vec2 aMeta;    // (layer, seed)

uniform mat4 uViewProj;
uniform float uTime;
uniform float uBreath;
uniform float uCrownOpen;
uniform float uCrownScale;
uniform vec3 uCrownPos;

out vec2 vUv;
out float vLayer;
out float vSeed;

void main() {
  float op = clamp(uCrownOpen, 0.15, 1.0);
  float u = aUv.x;
  float flare = mix(0.25, 1.0, op) * (0.94 + 0.08 * uBreath);
  float sway = 0.045 * sin(uTime * 1.9 + aMeta.y * 2.1 + u * 2.4) * u * u;

  vec3 lp = vec3(
    aPosition.x * flare + sway,
    aPosition.y * flare + sway * 0.7,
    aPosition.z * mix(0.55, 1.0, op)
  );

  float yaw = 0.06 * sin(uTime * 0.628318);
  float cy = cos(yaw);
  float sy = sin(yaw);
  lp.xy = vec2(cy * lp.x - sy * lp.y, sy * lp.x + cy * lp.y);

  vUv = aUv;
  vLayer = aMeta.x;
  vSeed = aMeta.y;

  gl_Position = uViewProj * vec4(uCrownPos + lp * uCrownScale, 1.0);
}
