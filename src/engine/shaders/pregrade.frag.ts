export const FULLSCREEN_VERT = `#version 300 es
precision highp float;

out vec2 v_uv;

void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  v_uv = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const PREGRADE_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_sourceTex;
uniform vec2 u_cropOffset;
uniform vec2 u_cropScale;
uniform int u_mirrorX;

uniform float u_brightness;
uniform float u_contrast;
uniform float u_saturation;
uniform float u_warmth;
uniform float u_hueShift;
uniform float u_colorLevels;

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  float ux = u_mirrorX == 1 ? (1.0 - v_uv.x) : v_uv.x;
  // Flip Y once so FBO space matches WebGL screen space (v_uv.y = 1 at top)
  vec2 srcUv = u_cropOffset + vec2(ux, 1.0 - v_uv.y) * u_cropScale;
  vec4 tex = texture(u_sourceTex, clamp(srcUv, 0.0005, 0.9995));
  vec3 col = tex.rgb;

  // Brightness & Contrast
  col += u_brightness;
  col = (col - 0.5) * u_contrast + 0.5;

  // Warmth (subtle R/B temperature shift)
  col.r += u_warmth * 0.14;
  col.g += u_warmth * 0.02;
  col.b -= u_warmth * 0.14;

  col = clamp(col, 0.0, 1.0);

  // Hue shift & Saturation
  if (abs(u_hueShift) > 0.001 || abs(u_saturation - 1.0) > 0.001) {
    vec3 hsv = rgb2hsv(col);
    hsv.x = fract(hsv.x + u_hueShift / 360.0);
    hsv.y = clamp(hsv.y * u_saturation, 0.0, 1.0);
    col = hsv2rgb(hsv);
  }

  // Coupled Posterize / Color Quantization (runs before tile neighbor matching)
  if (u_colorLevels < 31.5) {
    float lv = max(2.0, floor(u_colorLevels + 0.5));
    col = floor(col * (lv - 0.001)) / (lv - 1.0);
  }

  outColor = vec4(clamp(col, 0.0, 1.0), tex.a);
}
`;

export const BLUR_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_inputTex;
uniform vec2 u_direction;
uniform vec2 u_texelSize;

void main() {
  // 9-tap separable Gaussian blur using bilinear hardware offsets
  vec2 off1 = vec2(1.3846153846) * u_direction * u_texelSize;
  vec2 off2 = vec2(3.2307692308) * u_direction * u_texelSize;

  vec4 sum = texture(u_inputTex, v_uv) * 0.2270270270;
  sum += texture(u_inputTex, clamp(v_uv + off1, 0.001, 0.999)) * 0.3162162162;
  sum += texture(u_inputTex, clamp(v_uv - off1, 0.001, 0.999)) * 0.3162162162;
  sum += texture(u_inputTex, clamp(v_uv + off2, 0.001, 0.999)) * 0.0702702703;
  sum += texture(u_inputTex, clamp(v_uv - off2, 0.001, 0.999)) * 0.0702702703;

  outColor = sum;
}
`;
