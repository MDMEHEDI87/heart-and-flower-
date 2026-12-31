#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in float vAo;

out vec4 fragColor;

uniform vec3 uCameraPos;
uniform float uCoreVisibility;
uniform float uBeat;

const vec3 KEY_DIR = normalize(vec3(-0.50, -0.66, 0.60));
const vec3 RIM_DIR = normalize(vec3(0.85, 0.30, 0.25));

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uCameraPos - vWorldPos);
  float ndl = max(dot(n, KEY_DIR), 0.0);
  float rim = pow(clamp(1.0 - abs(dot(n, v)), 0.0, 1.0), 2.8);
  float rimLight = pow(max(dot(n, RIM_DIR), 0.0), 2.2);

  // Rich dark velvety ruby-violet core so zero harsh holes appear between petals from afar
  vec3 baseCol = mix(vec3(0.022, 0.001, 0.005), vec3(0.14, 0.006, 0.022), vAo);
  float upperViolet = smoothstep(0.12, 0.62, vWorldPos.z);
  baseCol = mix(baseCol, vec3(0.068, 0.012, 0.098), upperViolet * 0.68);

  vec3 col = baseCol * (0.38 + 0.92 * ndl) * (0.72 + 0.45 * uCoreVisibility);
  col += vec3(0.015, 0.045, 0.145) * rim * (0.35 + 0.55 * uBeat) * uCoreVisibility;
  col += vec3(0.06, 0.012, 0.10) * rimLight * 0.45 * uCoreVisibility;

  // Faint ghostly inner silhouette at low core visibility (00:05)
  float ghostAlpha = max(uCoreVisibility, 0.0);
  if (ghostAlpha < 0.01) discard;
  fragColor = vec4(col, 1.0);
}
