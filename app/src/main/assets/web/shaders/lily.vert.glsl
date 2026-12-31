#version 300 es
precision highp float;

// Per-vertex attributes (spider-lily petal cluster)
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in float aPetalSeed;

// Per-instance attributes (one anatomical heart flower)
layout(location = 4) in vec3 iPos;
layout(location = 5) in vec3 iBasisX;
layout(location = 6) in vec3 iBasisY;
layout(location = 7) in vec3 iBasisZ;
layout(location = 8) in vec4 iMetaA; // scale, kind, ao, seed
layout(location = 9) in vec4 iMetaB; // waveDist, gain, shade, rim

uniform mat4 uViewProj;
uniform float uTime;
uniform float uBeat;
uniform float uBreath;
uniform float uBloomFront; // -0.2 (hidden) -> 1.45 (all open)
uniform float uGlobalFade;
uniform float uIsTunnel;

out vec2 vUv;
out vec3 vNormal;
out vec3 vWorldPos;
out vec3 vLocalPos;
out float vKind;
out float vGain;
out float vShade;
out float vRim;
out float vBloom;
out float vFrontGlow;
out float vSeed;
out float vAo;

const vec3 HEART_CENTER = vec3(0.02, -0.02, 0.06);

void main() {
  float scale = iMetaA.x;
  float kind = iMetaA.y;
  float ao = iMetaA.z;
  float fSeed = iMetaA.w;
  float waveDist = iMetaB.x;

  // Reformation wave blossoming from the crown downward (00:05–00:08)
  float xWave = (uBloomFront - waveDist) / 0.24;
  float lit = (uIsTunnel > 0.5) ? 1.0 : smoothstep(0.0, 1.0, xWave);
  float frontGlow = (uIsTunnel > 0.5) ? 0.0 : exp(-pow((xWave - 0.35) / 0.48, 2.0)) * step(-0.5, xWave);

  if (lit * uGlobalFade < 0.008) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vBloom = 0.0;
    return;
  }

  // Organic breathing open/close curl
  float bWave = 0.5 + 0.5 * sin(uTime * 1.88495 + fSeed * 6.28318 * 0.15);
  float openFactor = mix(0.45, 1.0, lit) * (0.86 + 0.18 * bWave);

  // Subtle living petal sway
  float sway = 0.06 * sin(uTime * 1.65 + fSeed * 19.3 + aPetalSeed);
  vec3 lp = aPosition * vec3(openFactor, openFactor, mix(0.68, 1.05, openFactor));
  lp.x += sway * aUv.x;
  lp.y += sway * 0.6 * aUv.x;

  // Local -> world via instance orthonormal basis
  float finalScale = scale * sqrt(lit) * (0.90 + 0.16 * uBreath);
  vec3 localScaled = lp * finalScale;
  vec3 worldOffset =
    iBasisX * localScaled.x +
    iBasisY * localScaled.y +
    iBasisZ * localScaled.z;

  vec3 anchor = iPos;
  vec3 wn = normalize(
    iBasisX * aNormal.x +
    iBasisY * aNormal.y +
    iBasisZ * aNormal.z
  );

  if (uIsTunnel < 0.5) {
    // Heartbeat contraction & breathing expansion
    vec3 rel = anchor - HEART_CENTER;
    float vMask = 1.0 - smoothstep(0.18, 0.62, rel.z);
    float squeeze = uBeat * vMask;
    anchor = HEART_CENTER + rel * (1.0 - vec3(0.052, 0.052, 0.022) * squeeze);
    anchor = HEART_CENTER + (anchor - HEART_CENTER) * (1.0 + 0.024 * (uBreath - 0.5));
  }

  vec3 wp = anchor + worldOffset;
  vWorldPos = wp;
  vNormal = wn;
  vLocalPos = lp;
  vUv = aUv;
  vKind = kind;
  vGain = iMetaB.y;
  vShade = iMetaB.z;
  vRim = iMetaB.w;
  vBloom = lit * uGlobalFade;
  vFrontGlow = frontGlow;
  vSeed = fSeed + aPetalSeed;
  vAo = ao;

  gl_Position = uViewProj * vec4(wp, 1.0);
}
