#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform vec2 uHeartScreen;
uniform vec2 uCrownScreen;
uniform float uHeartScale;
uniform float uBreath;
uniform float uBeat;
uniform float uHeartGlow;
uniform float uSoloBlue;

void main() {
  vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  vec2 p = (vUv - 0.5) * aspect;

  // Deep obsidian-navy night canvas from flowers_grew.py NIGHT = (0.0016, 0.0016, 0.0050)
  vec3 col = vec3(0.0018, 0.0016, 0.0055);

  // Soft crimson atmospheric aura behind the heart body
  vec2 hOff = (vUv - uHeartScreen) * aspect;
  float rH = length(vec2(hOff.x, hOff.y * 0.86));
  float radH = max(uHeartScale, 0.16);
  float glowRed = exp(-pow(rH / (radH * 1.55), 2.0)) * 0.82 + exp(-pow(rH / (radH * 0.82), 2.0)) * 1.15;
  float breathK = (0.72 + 0.42 * uBreath + 0.25 * uBeat) * uHeartGlow;
  col += vec3(0.115, 0.008, 0.026) * glowRed * breathK;

  // Soft electric-blue atmospheric halo around the upper crown flower
  vec2 cOff = (vUv - uCrownScreen) * aspect;
  float rC = length(cOff);
  float glowBlue = exp(-pow(rC / (radH * 0.78), 2.0)) * 1.05 + exp(-pow(rC / (radH * 1.55), 2.0)) * 0.40;
  col += vec3(0.010, 0.038, 0.185) * glowBlue * breathK;

  // Lone glowing blue heart-like halo in the void (00:03–00:05)
  float rSolo = length(p);
  float soloAura = exp(-pow(rSolo / 0.22, 2.0)) * 0.65 + exp(-pow(rSolo / 0.52, 2.0)) * 0.30;
  col += vec3(0.010, 0.042, 0.210) * soloAura * uSoloBlue * (0.75 + 0.75 * uBeat);

  fragColor = vec4(col, 1.0);
}
