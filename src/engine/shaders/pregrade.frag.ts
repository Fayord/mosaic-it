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
uniform sampler2D u_sourceTexB;
uniform vec2 u_cropOffset;
uniform vec2 u_cropScale;
uniform vec2 u_cropOffsetB;
uniform vec2 u_cropScaleB;
uniform int u_mirrorX;

uniform vec2 u_resolution;
uniform float u_tileSizePx;
uniform float u_mosaicAngleRad;

// V2 Dual-Image Blend uniforms
uniform int u_blendEnabled;
uniform int u_mergeStyle; // 0=halftone, 1=split, 2=blend
uniform int u_borderMode; // 0=straight, 1=random-steps, 2=organic-noise, 3=wave, 4=radial, 5=luminance
uniform float u_blendPosition;
uniform float u_blendFeather;
uniform float u_blendAngleRad;
uniform float u_blendRandomness;
uniform float u_blendSeed;

// Pre-mosaic coupled tone & quantization
uniform float u_brightness;
uniform float u_contrast;
uniform float u_saturation;
uniform float u_warmth;
uniform float u_hueShift;
uniform float u_colorLevels;

vec2 rotate2d(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

float hash1(float n) {
  return fract(sin(n * 127.1 + 311.7) * 43758.5453123);
}

vec2 hash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash2(i).x;
  float b = hash2(i + vec2(1.0, 0.0)).x;
  float c = hash2(i + vec2(0.0, 1.0)).x;
  float d = hash2(i + vec2(1.0, 1.0)).x;
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 3; i++) {
    v += amp * valueNoise(p);
    p = p * 2.07 + vec2(13.1, 7.7);
    amp *= 0.5;
  }
  return v;
}

float bayer4x4(vec2 cell) {
  ivec2 p = ivec2(mod(cell, 4.0));
  int idx = p.y * 4 + p.x;
  const float m[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return (m[idx] + 0.5) / 16.0;
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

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

float evalBorderTransition(vec2 evalUv, vec2 cell, float S, vec3 colA) {
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 centered = evalUv - 0.5;
  vec2 pAspect = vec2(centered.x * aspect, centered.y);
  vec2 pRot = rotate2d(pAspect, u_blendAngleRad);
  float span = abs(cos(u_blendAngleRad)) * aspect + abs(sin(u_blendAngleRad));
  float axisCoord = pRot.x / max(span, 0.001) + 0.5;
  float orthoCoord = pRot.y;

  float signedDist = 0.0;

  if (u_borderMode == 0) {
    // Straight line
    signedDist = axisCoord - u_blendPosition;
  } else if (u_borderMode == 1) {
    // Random mosaic tile steps
    float stripIdx = floor((orthoCoord * max(u_resolution.x, u_resolution.y)) / max(S, 4.0));
    float stepShift = (hash1(stripIdx + u_blendSeed * 19.1) - 0.5) * u_blendRandomness * 0.56;
    float cellShift = (hash2(cell + vec2(u_blendSeed * 3.7)).x - 0.5) * u_blendRandomness * 0.28;
    signedDist = (axisCoord + stepShift + cellShift) - u_blendPosition;
  } else if (u_borderMode == 2) {
    // Organic random noise borderline
    float n = fbm(pAspect * 4.2 + vec2(u_blendSeed * 0.31, u_blendSeed * 0.67));
    signedDist = (axisCoord + (n - 0.5) * u_blendRandomness * 0.78) - u_blendPosition;
  } else if (u_borderMode == 3) {
    // Sine wave contour
    float w1 = sin(orthoCoord * 14.0 + u_blendSeed * 0.4) * 0.20;
    float w2 = sin(orthoCoord * 29.0 - u_blendSeed * 0.8) * 0.07;
    signedDist = (axisCoord + (w1 + w2) * u_blendRandomness) - u_blendPosition;
  } else if (u_borderMode == 4) {
    // Radial spotlight / splash
    float maxR = 0.5 * length(vec2(aspect, 1.0));
    float rNorm = length(pAspect) / max(maxR, 0.001);
    float splash = (fbm(pAspect * 5.2 + vec2(u_blendSeed * 0.43)) - 0.5) * u_blendRandomness * 0.48;
    signedDist = (rNorm + splash) - u_blendPosition;
  } else {
    // Luminance tonal mask
    float lum = luma(colA);
    float jitterLum = (hash2(cell + vec2(u_blendSeed)).x - 0.5) * u_blendRandomness * 0.25;
    signedDist = (lum + jitterLum) - (1.0 - u_blendPosition);
  }

  float halfWidth = max(0.003, u_blendFeather * 0.62);
  return smoothstep(-halfWidth, halfWidth, signedDist);
}

void main() {
  float ux = u_mirrorX == 1 ? (1.0 - v_uv.x) : v_uv.x;
  vec2 srcUvA = u_cropOffset + vec2(ux, 1.0 - v_uv.y) * u_cropScale;
  vec4 texA = texture(u_sourceTex, clamp(srcUvA, 0.0005, 0.9995));
  vec3 col = texA.rgb;
  float halftoneScaleHint = 1.0;

  if (u_blendEnabled == 1) {
    vec2 srcUvB = u_cropOffsetB + vec2(v_uv.x, 1.0 - v_uv.y) * u_cropScaleB;
    vec3 colB = texture(u_sourceTexB, clamp(srcUvB, 0.0005, 0.9995)).rgb;

    float S = max(4.0, u_tileSizePx);
    vec2 gPx = rotate2d(v_uv * u_resolution - u_resolution * 0.5, u_mosaicAngleRad);
    vec2 cell = floor(gPx / S);
    vec2 cellCenterPx = rotate2d((cell + 0.5) * S, -u_mosaicAngleRad) + u_resolution * 0.5;
    vec2 cellUv = clamp(cellCenterPx / u_resolution, 0.001, 0.999);

    if (u_mergeStyle == 2) {
      // Smooth Cross-Blend
      float t = evalBorderTransition(v_uv, cell, S, col);
      col = mix(col, colB, t);
    } else if (u_mergeStyle == 1) {
      // Whole-tile Split (with optional random tile scatter across feather zone)
      vec2 cellSrcUvA = u_cropOffset + vec2(u_mirrorX == 1 ? (1.0 - cellUv.x) : cellUv.x, 1.0 - cellUv.y) * u_cropScale;
      vec3 cellColA = texture(u_sourceTex, clamp(cellSrcUvA, 0.001, 0.999)).rgb;
      float t = evalBorderTransition(cellUv, cell, S, cellColA);
      float thresh = u_blendFeather > 0.04
        ? clamp(hash2(cell + vec2(u_blendSeed * 5.1, 11.3)).x, 0.05, 0.95)
        : 0.5;
      float pickB = step(thresh, t);
      col = mix(col, colB, pickB);
    } else {
      // Halftone Merge: ordered Bayer halftone weave + dot scale hint stored in alpha
      vec2 cellSrcUvA = u_cropOffset + vec2(u_mirrorX == 1 ? (1.0 - cellUv.x) : cellUv.x, 1.0 - cellUv.y) * u_cropScale;
      vec3 cellColA = texture(u_sourceTex, clamp(cellSrcUvA, 0.001, 0.999)).rgb;
      float t = evalBorderTransition(cellUv, cell, S, cellColA);
      // At very wide feather, keep an active halftone weave across the whole canvas
      float weaveT = mix(t, mix(0.5, t, 0.42), smoothstep(0.75, 1.0, u_blendFeather));
      float dither = bayer4x4(cell);
      float pickB = step(dither, weaveT);
      col = mix(col, colB, pickB);
      // Modulate tile scale subtly in the active halftone transition band
      float bandActivity = 1.0 - abs(weaveT * 2.0 - 1.0);
      float winnerStrength = pickB > 0.5 ? weaveT : (1.0 - weaveT);
      halftoneScaleHint = mix(1.0, clamp(0.58 + winnerStrength * 0.62, 0.52, 1.15), bandActivity * 0.85);
    }
  }

  // Brightness & Contrast
  col += u_brightness;
  col = (col - 0.5) * u_contrast + 0.5;

  // Warmth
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

  // Coupled Posterize / Color Quantization
  if (u_colorLevels < 31.5) {
    float lv = max(2.0, floor(u_colorLevels + 0.5));
    col = floor(col * (lv - 0.001)) / (lv - 1.0);
  }

  outColor = vec4(clamp(col, 0.0, 1.0), clamp(halftoneScaleHint * 0.5, 0.0, 1.0));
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
  vec2 off1 = vec2(1.3846153846) * u_direction * u_texelSize;
  vec2 off2 = vec2(3.2307692308) * u_direction * u_texelSize;

  vec4 sum = texture(u_inputTex, v_uv) * 0.2270270270;
  sum += texture(u_inputTex, clamp(v_uv + off1, 0.001, 0.999)) * 0.3162162162;
  sum += texture(u_inputTex, clamp(v_uv - off1, 0.001, 0.999)) * 0.3162162162;
  sum += texture(u_inputTex, clamp(v_uv + off2, 0.001, 0.999)) * 0.0702702703;
  sum += texture(u_inputTex, clamp(v_uv - off2, 0.001, 0.999)) * 0.0702702703;

  outColor = vec4(sum.rgb, 1.0);
}
`;
