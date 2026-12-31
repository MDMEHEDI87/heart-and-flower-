#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vMeta; // waveDist, colorType, branchU

out vec4 fragColor;

uniform float uBloomFront;
uniform float uGlobalFade;
uniform float uBeat;

void main() {
  float waveDist = vMeta.x;
  float colorType = vMeta.y;
  float xWave = (uBloomFront - waveDist) / 0.16;
  float grow = smoothstep(-0.3, 0.7, xWave);
  if (grow * uGlobalFade < 0.01) discard;

  float hot = exp(-pow((xWave - 0.15) / 0.36, 2.0));
  float edge = 1.0 - abs(vUv.y);
  float core = smoothstep(0.0, 0.65, edge);

  vec3 baseCol = (colorType < 0.5)
    ? vec3(0.04, 0.14, 0.92)
    : vec3(0.58, 0.04, 0.24);
  vec3 hotCol = vec3(0.38, 0.85, 1.95);
  vec3 col = baseCol * (0.65 + 1.15 * uBeat) + hotCol * hot * 1.45;
  float a = core * grow * uGlobalFade * 0.85;
  fragColor = vec4(col * a, a);
}
