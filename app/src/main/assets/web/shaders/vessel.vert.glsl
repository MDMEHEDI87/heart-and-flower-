#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec3 aMeta; // (waveDist, colorType, branchU)

uniform mat4 uViewProj;
uniform float uBeat;
uniform float uBreath;

out vec2 vUv;
out vec3 vMeta;

const vec3 HEART_CENTER = vec3(0.02, -0.02, 0.06);

void main() {
  vec3 rel = aPosition - HEART_CENTER;
  float vMask = 1.0 - smoothstep(0.18, 0.62, rel.z);
  float squeeze = uBeat * vMask;
  vec3 pos = HEART_CENTER + rel * (1.0 - vec3(0.052, 0.052, 0.022) * squeeze);
  pos = HEART_CENTER + (pos - HEART_CENTER) * (1.0 + 0.024 * (uBreath - 0.5));

  vUv = aUv;
  vMeta = aMeta;
  gl_Position = uViewProj * vec4(pos, 1.0);
}
