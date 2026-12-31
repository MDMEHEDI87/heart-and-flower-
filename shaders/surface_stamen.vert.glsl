#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aUv;
layout(location = 2) in float aFlag; // 0 = filament, 1 = golden anther bead

layout(location = 3) in vec3 iPos;
layout(location = 4) in vec3 iBasisX;
layout(location = 5) in vec3 iBasisY;
layout(location = 6) in vec3 iBasisZ;
layout(location = 7) in vec4 iMetaA; // scale, kind, ao, seed
layout(location = 8) in vec4 iMetaB; // waveDist, gain, shade, rim

uniform mat4 uViewProj;
uniform float uTime;
uniform float uBeat;
uniform float uBreath;
uniform float uBloomFront;
uniform float uGlobalFade;

out vec2 vUv;
out float vFlag;
out float vKind;
out float vGain;
out float vAlpha;

const vec3 HEART_CENTER = vec3(0.02, -0.02, 0.06);

void main() {
  float scale = iMetaA.x;
  float kind = iMetaA.y;
  float fSeed = iMetaA.w;
  float waveDist = iMetaB.x;

  float xWave = (uBloomFront - waveDist) / 0.24;
  float lit = smoothstep(0.0, 1.0, xWave);
  if (lit * uGlobalFade < 0.04) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vAlpha = 0.0;
    return;
  }

  float bWave = 0.5 + 0.5 * sin(uTime * 1.88495 + fSeed * 0.9);
  float finalScale = scale * sqrt(lit) * (0.88 + 0.16 * bWave);
  vec3 localScaled = aPosition * finalScale;
  vec3 worldOffset =
    iBasisX * localScaled.x +
    iBasisY * localScaled.y +
    iBasisZ * localScaled.z;

  vec3 anchor = iPos;
  vec3 rel = anchor - HEART_CENTER;
  float vMask = 1.0 - smoothstep(0.18, 0.62, rel.z);
  float squeeze = uBeat * vMask;
  anchor = HEART_CENTER + rel * (1.0 - vec3(0.052, 0.052, 0.022) * squeeze);
  anchor = HEART_CENTER + (anchor - HEART_CENTER) * (1.0 + 0.024 * (uBreath - 0.5));

  vUv = aUv;
  vFlag = aFlag;
  vKind = kind;
  vGain = iMetaB.y;
  vAlpha = lit * uGlobalFade;
  gl_Position = uViewProj * vec4(anchor + worldOffset, 1.0);
}
