#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aAo;

uniform mat4 uViewProj;
uniform float uTime;
uniform float uBeat;
uniform float uBreath;

out vec3 vWorldPos;
out vec3 vNormal;
out float vAo;

const vec3 HEART_CENTER = vec3(0.02, -0.02, 0.06);

void main() {
  // Subtle organic lub-dub contraction on lower ventricles (matches flowers_grew.py beat())
  vec3 rel = aPosition - HEART_CENTER;
  float vMask = 1.0 - smoothstep(0.18, 0.62, rel.z);
  float squeeze = uBeat * vMask;
  vec3 pos = HEART_CENTER + rel * (1.0 - vec3(0.052, 0.052, 0.022) * squeeze);
  // Subtle gentle breathing expansion
  pos = HEART_CENTER + (pos - HEART_CENTER) * (1.0 + 0.024 * (uBreath - 0.5));

  vWorldPos = pos;
  vNormal = normalize(aNormal);
  vAo = aAo;
  gl_Position = uViewProj * vec4(pos, 1.0);
}
