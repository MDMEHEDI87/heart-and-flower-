#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 iBasePos;
layout(location = 2) in vec4 iAttr; // size, phase, colorMix, bright
layout(location = 3) in float iMode; // 0 = outer ambient, 1 = void drift

uniform mat4 uViewProj;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTimeNorm; // 0..1 loop
uniform float uBreath;
uniform float uVoidBlend;

out vec2 vUv;
out vec3 vColor;
out float vAlpha;

void main() {
  float size = iAttr.x;
  float phase = iAttr.y;
  float colorMix = iAttr.z;
  float bright = iAttr.w;

  float t = fract(phase + uTimeNorm);
  float zRise = -1.55 + 3.45 * t;
  float radial = (1.0 - 0.06 * (uBreath - 0.5));
  vec3 pos = vec3(
    iBasePos.x * radial + 0.12 * sin(6.28318 * (uTimeNorm + colorMix)),
    iBasePos.y * radial + 0.10 * cos(6.28318 * (uTimeNorm + phase)),
    (iMode > 0.5) ? (iBasePos.z + 0.25 * sin(6.28318 * t)) : zRise
  );

  float edgeFade = pow(sin(3.14159 * t), 0.65);
  float modeVis = (iMode > 0.5) ? mix(0.20, 1.0, uVoidBlend) : mix(1.0, 0.35, uVoidBlend);

  vec3 colRed = vec3(1.85, 0.26, 0.14);
  vec3 colBlue = vec3(0.32, 0.60, 1.85);
  vec3 colViolet = vec3(1.05, 0.22, 1.35);
  vColor = (colorMix < 0.45) ? colRed : (colorMix < 0.80) ? colBlue : colViolet;
  vAlpha = bright * edgeFade * modeVis * 0.82;
  vUv = aCorner;

  vec3 wp = pos + (uCamRight * aCorner.x + uCamUp * aCorner.y) * size;
  gl_Position = uViewProj * vec4(wp, 1.0);
}
