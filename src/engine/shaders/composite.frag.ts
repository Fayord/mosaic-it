export const COMPOSITE_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_gradedTex;
uniform sampler2D u_blurTex;
uniform sampler2D u_rawSourceTex;
uniform sampler2D u_rawSourceTexB;

uniform vec2 u_resolution;
uniform vec2 u_cropOffset;
uniform vec2 u_cropScale;
uniform vec2 u_cropOffsetB;
uniform vec2 u_cropScaleB;
uniform int u_mirrorX;
uniform int u_blendEnabled;

// Mosaic geometry
uniform int u_shape; // 0=square, 1=circle, 2=hex, 3=triangle, 4=diamond, 5=voronoi, 6=cross, 7=pill
uniform float u_tileSizePx;
uniform float u_gap;
uniform float u_connectThreshold;
uniform float u_softness;
uniform float u_cornerRounding;
uniform float u_halftoneScale;
uniform float u_angleRad;
uniform float u_jitter;

// Grout / background
uniform int u_groutMode; // 0=solid, 1=blurred, 2=transparent
uniform vec3 u_groutColor;
uniform int u_previewChecker; // 1 on interactive canvas when transparent, 0 on PNG export

// Output color & FX
uniform float u_colorLevels;
uniform int u_colorMode; // 0=full, 1=gray, 2=duotone, 3=matrix, 4=amber, 5=thermal
uniform vec3 u_duotoneShadow;
uniform vec3 u_duotoneHighlight;
uniform int u_invert;
uniform float u_tileGlow;
uniform float u_vignette;
uniform float u_mix;
uniform int u_compareRaw;

// Pointer interaction
uniform int u_interactMode; // 0=off, 1=push, 2=attract
uniform vec2 u_pointerUv;
uniform int u_pointerActive;
uniform float u_interactStrength;
uniform float u_interactRadius;

vec2 hash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

float colorDistance(vec3 a, vec3 b) {
  vec3 diff = (a - b) * vec3(0.58, 0.72, 0.48);
  return length(diff);
}

float connectWeight(vec3 a, vec3 b) {
  if (u_connectThreshold <= 0.001) return 0.0;
  float d = colorDistance(a, b);
  return smoothstep(u_connectThreshold, u_connectThreshold * 0.25 - 0.002, d);
}

float smin(float a, float b, float k) {
  if (k <= 0.0001) return min(a, b);
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

vec2 rotate2d(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

vec2 applyPointerWarp(vec2 pPx) {
  if (u_interactMode == 0 || u_pointerActive == 0) return pPx;
  vec2 pointerPx = u_pointerUv * u_resolution;
  vec2 delta = pPx - pointerPx;
  float radiusPx = max(24.0, u_interactRadius * min(u_resolution.x, u_resolution.y));
  float dist = length(delta);
  if (dist >= radiusPx || dist < 0.001) return pPx;
  float falloff = pow(1.0 - dist / radiusPx, 2.0);
  float dir = u_interactMode == 1 ? -1.0 : 1.0; // push displaces sample inward so tiles push outward
  return pPx + normalize(delta) * falloff * u_interactStrength * radiusPx * 0.42 * dir;
}

vec2 gridToScreenPx(vec2 gPx) {
  vec2 center = u_resolution * 0.5;
  return rotate2d(gPx, -u_angleRad) + center;
}

vec4 sampleCellData(vec2 gCenterPx) {
  vec2 screenPx = gridToScreenPx(gCenterPx);
  vec2 uv = clamp(screenPx / u_resolution, 0.001, 0.999);
  float lod = clamp(log2(max(1.0, u_tileSizePx * 0.55)), 0.0, 6.0);
  vec4 samp = textureLod(u_gradedTex, uv, lod);
  vec3 col = samp.rgb;
  if (u_colorLevels < 31.5) {
    float lv = max(2.0, floor(u_colorLevels + 0.5));
    col = floor(col * (lv - 0.001) + 0.5 / lv) / (lv - 1.0);
    col = clamp(col, 0.0, 1.0);
  }
  float blendScale = u_blendEnabled == 1 ? clamp(samp.a * 2.0, 0.52, 1.15) : 1.0;
  return vec4(col, blendScale);
}

vec3 sampleCellColor(vec2 gCenterPx) {
  return sampleCellData(gCenterPx).rgb;
}

float halftoneFactor(vec3 col) {
  if (abs(u_halftoneScale) < 0.001) return 1.0;
  float y = luma(col);
  // u_halftoneScale > 0: dark ink grows, bright shrinks; < 0: bright LED grows, dark shrinks
  float target = u_halftoneScale > 0.0 ? (1.0 - y) : y;
  float amt = abs(u_halftoneScale);
  return mix(1.0, mix(0.22, 1.28, target), amt);
}

float cellScaleFactor(vec2 gCenterPx, vec3 col) {
  float ht = halftoneFactor(col);
  if (u_blendEnabled == 0) return ht;
  vec2 screenPx = gridToScreenPx(gCenterPx);
  vec2 uv = clamp(screenPx / u_resolution, 0.001, 0.999);
  float blendScale = clamp(textureLod(u_gradedTex, uv, 0.0).a * 2.0, 0.52, 1.15);
  return ht * blendScale;
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - vec2(r));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

float sdHexagon(vec2 p, float r) {
  const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}

float sdEquilateralTriangle(vec2 p, float r) {
  const float k = 1.7320508;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
  p.x -= clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}

float sdCrossArms(vec2 p, float armHalfLen, float armHalfThick, float roundR) {
  float dH = sdRoundBox(p, vec2(armHalfLen, armHalfThick), roundR);
  float dV = sdRoundBox(p, vec2(armHalfThick, armHalfLen), roundR);
  return min(dH, dV);
}

vec2 cellJitterOffset(vec2 cell, float S) {
  if (u_jitter <= 0.001) return vec2(0.0);
  return (hash2(cell) - 0.5) * u_jitter * S * 0.34;
}

// Square / Circle / Cross / Pill / Diamond evaluation on orthogonal grid
void evalGridShapes(vec2 gPx, float S, out float outDist, out vec3 outCol) {
  // Diamond rotates the grid an extra 45 deg internally
  vec2 workPx = u_shape == 4 ? rotate2d(gPx, 0.785398163) : gPx;
  vec2 baseCell = floor(workPx / S);
  float baseHalf = S * 0.5 * clamp(1.0 - u_gap, 0.12, 1.45);

  float minDist = 1e6;
  vec3 bestCol = vec3(0.0);
  vec3 accumCol = vec3(0.0);
  float accumW = 0.0;

  // Center cell reference
  vec2 c0CenterWork = (baseCell + 0.5) * S + cellJitterOffset(baseCell, S);
  vec2 c0CenterG = u_shape == 4 ? rotate2d(c0CenterWork, -0.785398163) : c0CenterWork;
  vec3 c0Col = sampleCellColor(c0CenterG);
  float r0 = max(1.2, baseHalf * cellScaleFactor(c0CenterG, c0Col));

  // Evaluate 3x3 cells so overlapping / jittered / halftone-grown neighbors never clip at cell borders
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 nc = baseCell + vec2(float(dx), float(dy));
      vec2 nCenterWork = (nc + 0.5) * S + cellJitterOffset(nc, S);
      vec2 nCenterG = u_shape == 4 ? rotate2d(nCenterWork, -0.785398163) : nCenterWork;
      vec3 nCol = sampleCellColor(nCenterG);
      float rn = max(1.2, baseHalf * cellScaleFactor(nCenterG, nCol));
      vec2 local = workPx - nCenterWork;

      float dShape = 1e5;
      if (u_shape == 0 || u_shape == 4) {
        float cr = u_cornerRounding * rn * 0.92;
        dShape = sdRoundBox(local, vec2(rn), cr);
      } else if (u_shape == 1) {
        dShape = length(local) - rn;
      } else if (u_shape == 6) {
        float thick = clamp(rn * mix(0.36, 0.56, u_cornerRounding), 1.0, rn);
        float cr = u_cornerRounding * thick * 0.85;
        dShape = sdCrossArms(local, rn, thick, cr);
      } else {
        // Pill / Scanline bar (u_shape == 7)
        float barW = max(rn, S * 0.44);
        float barH = clamp(rn * 0.68, 1.0, S * 0.48);
        float cr = mix(1.0, barH * 0.95, max(0.35, u_cornerRounding));
        dShape = sdRoundBox(local, vec2(barW, barH), min(cr, min(barW, barH)));
      }

      if (dShape < minDist) {
        minDist = dShape;
        bestCol = nCol;
      }

      float prox = exp(-max(0.0, dShape) / max(1.5, S * 0.18));
      accumCol += nCol * prox;
      accumW += prox;
    }
  }

  // Neighbor Color-Similarity Bridging across 4 cardinal neighbors (+ 2x2 pinhole fill)
  if (u_connectThreshold > 0.001) {
    float smoothK = S * mix(0.04, 0.34, (u_shape == 1) ? 0.85 : u_cornerRounding * 0.65);
    const vec2 dirs[4] = vec2[4](
      vec2(1.0, 0.0),
      vec2(-1.0, 0.0),
      vec2(0.0, 1.0),
      vec2(0.0, -1.0)
    );

    for (int i = 0; i < 4; i++) {
      vec2 nc = baseCell + dirs[i];
      vec2 nCenterWork = (nc + 0.5) * S + cellJitterOffset(nc, S);
      vec2 nCenterG = u_shape == 4 ? rotate2d(nCenterWork, -0.785398163) : nCenterWork;
      vec3 nCol = sampleCellColor(nCenterG);
      float w = connectWeight(c0Col, nCol);
      if (w > 0.01) {
        float rn = max(1.2, baseHalf * halftoneFactor(nCol));
        float bridgeThick = min(r0, rn) * mix(0.45, 0.98, w);
        if (u_shape == 6) {
          bridgeThick *= 0.45;
        } else if (u_shape == 7 && abs(dirs[i].y) > 0.5) {
          bridgeThick *= 0.62;
        }
        float dSeg = sdSegment(workPx, c0CenterWork, nCenterWork) - bridgeThick;
        if (u_shape == 0 || u_shape == 4) {
          vec2 mid = 0.5 * (c0CenterWork + nCenterWork);
          vec2 halfSpan = abs(nCenterWork - c0CenterWork) * 0.5 +
            (abs(dirs[i].x) > 0.5 ? vec2(0.0, bridgeThick) : vec2(bridgeThick, 0.0));
          dSeg = sdRoundBox(workPx - mid, halfSpan, u_cornerRounding * bridgeThick * 0.35);
        }
        minDist = smin(minDist, dSeg, smoothK);
        float bridgeInfluence = w * exp(-max(0.0, dSeg) / max(1.5, S * 0.25));
        accumCol += 0.5 * (c0Col + nCol) * bridgeInfluence * 2.0;
        accumW += bridgeInfluence * 2.0;
      }
    }

    // Diagonal bridges for Circles, or 2x2 quad center-hole fill for Squares/Diamonds
    const vec2 quads[4] = vec2[4](
      vec2(1.0, 1.0),
      vec2(-1.0, 1.0),
      vec2(1.0, -1.0),
      vec2(-1.0, -1.0)
    );
    for (int q = 0; q < 4; q++) {
      vec2 qDir = quads[q];
      vec2 cX = baseCell + vec2(qDir.x, 0.0);
      vec2 cY = baseCell + vec2(0.0, qDir.y);
      vec2 cXY = baseCell + qDir;

      vec2 pXYWork = (cXY + 0.5) * S + cellJitterOffset(cXY, S);
      vec3 colX = sampleCellColor(u_shape == 4 ? rotate2d((cX + 0.5) * S, -0.785398163) : (cX + 0.5) * S);
      vec3 colY = sampleCellColor(u_shape == 4 ? rotate2d((cY + 0.5) * S, -0.785398163) : (cY + 0.5) * S);
      vec3 colXY = sampleCellColor(u_shape == 4 ? rotate2d(pXYWork, -0.785398163) : pXYWork);

      if (u_shape == 1) {
        float wDiag = connectWeight(c0Col, colXY) * 0.82;
        if (wDiag > 0.05) {
          float rXY = max(1.2, baseHalf * halftoneFactor(colXY));
          float dDiag = sdSegment(workPx, c0CenterWork, pXYWork) - min(r0, rXY) * 0.58 * wDiag;
          minDist = smin(minDist, dDiag, smoothK);
        }
      } else if (u_shape == 0 || u_shape == 4) {
        float wQuad = min(
          min(connectWeight(c0Col, colX), connectWeight(c0Col, colY)),
          connectWeight(c0Col, colXY)
        );
        if (wQuad > 0.15) {
          vec2 cornerCenter = (baseCell + 0.5 + 0.5 * qDir) * S;
          float patchHalf = max(1.0, (S * 0.5 - r0 + 2.0) * wQuad);
          float dCorner = sdRoundBox(workPx - cornerCenter, vec2(patchHalf), 0.0);
          minDist = min(minDist, dCorner);
        }
      }
    }
  }

  outDist = minDist;
  outCol = mix(bestCol, accumCol / max(accumW, 0.0001), clamp(u_connectThreshold * 1.4, 0.0, 0.72));
}

// Pointy-top axial hexagon lattice + 6-neighbor bridging + 3-way vertex fill
vec2 pixelToHex(vec2 p, float hexR) {
  float q = (1.7320508 * p.x - p.y) / (3.0 * hexR);
  float r = (2.0 * p.y) / (3.0 * hexR);
  return vec2(q, r);
}

vec2 hexRound(vec2 qr) {
  float x = qr.x;
  float z = qr.y;
  float y = -x - z;
  float rx = floor(x + 0.5);
  float ry = floor(y + 0.5);
  float rz = floor(z + 0.5);
  float dx = abs(rx - x);
  float dy = abs(ry - y);
  float dz = abs(rz - z);
  if (dx > dy && dx > dz) {
    rx = -ry - rz;
  } else if (dy > dz) {
    ry = -rx - rz;
  } else {
    rz = -rx - ry;
  }
  return vec2(rx, rz);
}

vec2 hexToPixel(vec2 qr, float hexR) {
  float x = hexR * 1.7320508 * (qr.x + qr.y * 0.5);
  float y = hexR * 1.5 * qr.y;
  return vec2(x, y);
}

void evalHexShape(vec2 gPx, float S, out float outDist, out vec3 outCol) {
  float hexR = S * 0.58;
  vec2 centerQR = hexRound(pixelToHex(gPx, hexR));
  float inradius = hexR * 0.8660254;
  float baseRadius = inradius * clamp(1.0 - u_gap, 0.14, 1.38);

  vec2 c0Px = hexToPixel(centerQR, hexR) + cellJitterOffset(centerQR, S * 0.65);
  vec3 c0Col = sampleCellColor(c0Px);
  float r0 = max(1.2, baseRadius * cellScaleFactor(c0Px, c0Col));
  float roundR = u_cornerRounding * r0 * 0.55;

  float minDist = sdHexagon(rotate2d(gPx - c0Px, 0.5235988), max(0.5, r0 - roundR)) - roundR;
  vec3 bestCol = c0Col;
  vec3 accumCol = c0Col;
  float accumW = 1.0;

  const vec2 hexDirs[6] = vec2[6](
    vec2(1.0, 0.0),
    vec2(1.0, -1.0),
    vec2(0.0, -1.0),
    vec2(-1.0, 0.0),
    vec2(-1.0, 1.0),
    vec2(0.0, 1.0)
  );

  float neighborW[6];
  vec2 neighborPos[6];
  vec3 neighborCol[6];

  for (int i = 0; i < 6; i++) {
    vec2 nQR = centerQR + hexDirs[i];
    vec2 nPx = hexToPixel(nQR, hexR) + cellJitterOffset(nQR, S * 0.65);
    vec3 nCol = sampleCellColor(nPx);
    float rn = max(1.2, baseRadius * cellScaleFactor(nPx, nCol));
    float rrn = u_cornerRounding * rn * 0.55;
    float dN = sdHexagon(rotate2d(gPx - nPx, 0.5235988), max(0.5, rn - rrn)) - rrn;

    if (dN < minDist) {
      minDist = dN;
      bestCol = nCol;
    }

    float w = connectWeight(c0Col, nCol);
    neighborW[i] = w;
    neighborPos[i] = nPx;
    neighborCol[i] = nCol;

    if (w > 0.01) {
      float bridgeR = min(r0, rn) * 0.84 * w;
      float dBridge = sdSegment(gPx, c0Px, nPx) - bridgeR;
      minDist = smin(minDist, dBridge, S * 0.14);
      accumCol += nCol * w;
      accumW += w;
    }
  }

  // Fill 3-way honeycomb corners when two adjacent hex neighbors also match
  if (u_connectThreshold > 0.001) {
    for (int i = 0; i < 6; i++) {
      int nextI = (i + 1) % 6;
      float wTri = min(
        min(neighborW[i], neighborW[nextI]),
        connectWeight(neighborCol[i], neighborCol[nextI])
      );
      if (wTri > 0.12) {
        vec2 triVertex = (c0Px + neighborPos[i] + neighborPos[nextI]) / 3.0;
        float dPatch = length(gPx - triVertex) - inradius * 0.55 * wTri;
        minDist = smin(minDist, dPatch, S * 0.1);
      }
    }
  }

  outDist = minDist;
  outCol = mix(bestCol, accumCol / accumW, clamp(u_connectThreshold * 1.35, 0.0, 0.72));
}

// Equilateral triangle lattice with 3-edge neighbor wall dissolution
void evalTriangleShape(vec2 gPx, float S, out float outDist, out vec3 outCol) {
  float triSide = S * 1.22;
  float h = triSide * 0.8660254;
  float v = gPx.y / h;
  float u = gPx.x / triSide - v * 0.5;

  vec2 cell = floor(vec2(u, v));
  vec2 f = fract(vec2(u, v));
  bool isUp = (f.x + f.y) < 1.0;

  vec2 vA;
  vec2 vB;
  vec2 vC;
  vec2 nCentroids[3];

  if (isUp) {
    vA = vec2((cell.x + cell.y * 0.5) * triSide, cell.y * h);
    vB = vec2((cell.x + 1.0 + cell.y * 0.5) * triSide, cell.y * h);
    vC = vec2((cell.x + (cell.y + 1.0) * 0.5) * triSide, (cell.y + 1.0) * h);
    // 3 edge-sharing downward triangles
    nCentroids[0] = (vA + vB + vec2((cell.x + 1.0 + (cell.y - 1.0) * 0.5) * triSide, (cell.y - 1.0) * h)) / 3.0;
    nCentroids[1] = (vB + vC + vec2((cell.x + 1.0 + (cell.y + 1.0) * 0.5) * triSide, (cell.y + 1.0) * h)) / 3.0;
    nCentroids[2] = (vC + vA + vec2((cell.x - 1.0 + (cell.y + 1.0) * 0.5) * triSide, (cell.y + 1.0) * h)) / 3.0;
  } else {
    vA = vec2((cell.x + 1.0 + (cell.y + 1.0) * 0.5) * triSide, (cell.y + 1.0) * h);
    vB = vec2((cell.x + (cell.y + 1.0) * 0.5) * triSide, (cell.y + 1.0) * h);
    vC = vec2((cell.x + 1.0 + cell.y * 0.5) * triSide, cell.y * h);
    nCentroids[0] = (vA + vB + vec2((cell.x + (cell.y + 2.0) * 0.5) * triSide, (cell.y + 2.0) * h)) / 3.0;
    nCentroids[1] = (vB + vC + vec2((cell.x + cell.y * 0.5) * triSide, cell.y * h)) / 3.0;
    nCentroids[2] = (vC + vA + vec2((cell.x + 2.0 + cell.y * 0.5) * triSide, cell.y * h)) / 3.0;
  }

  vec2 centroidPx = (vA + vB + vC) / 3.0;
  vec3 c0Col = sampleCellColor(centroidPx);

  // Inward-pointing half-plane distances for the 3 edges (vA->vB, vB->vC, vC->vA)
  vec2 edgesA[3] = vec2[3](vA, vB, vC);
  vec2 edgesB[3] = vec2[3](vB, vC, vA);

  float inradius = triSide * 0.28867513;
  float htScale = cellScaleFactor(centroidPx, c0Col);
  float baseInset = inradius * (1.0 - clamp((1.0 - u_gap) * htScale, 0.16, 1.35));

  float maxEdgeDist = -1e5;
  vec3 accumCol = c0Col;
  float accumW = 1.0;

  for (int e = 0; e < 3; e++) {
    vec2 ea = edgesA[e];
    vec2 eb = edgesB[e];
    vec2 edgeDir = normalize(eb - ea);
    // Outward normal away from centroid
    vec2 nOut = vec2(edgeDir.y, -edgeDir.x);
    if (dot(nOut, ea - centroidPx) < 0.0) {
      nOut = -nOut;
    }

    vec3 nCol = sampleCellColor(nCentroids[e]);
    float w = connectWeight(c0Col, nCol);
    // Dissolve shared wall when neighbor matches
    float inset = mix(baseInset, min(0.0, baseInset), w);
    if (w > 0.05) {
      inset -= S * 0.04 * w;
      accumCol += nCol * w * 0.85;
      accumW += w * 0.85;
    }

    float dWall = dot(gPx - ea, nOut) + inset;
    maxEdgeDist = max(maxEdgeDist, dWall);
  }

  // Optional corner rounding via equilateral SDF blend
  if (u_cornerRounding > 0.02) {
    vec2 localTri = gPx - centroidPx;
    if (!isUp) localTri.y = -localTri.y;
    float rEqui = max(1.0, (inradius - baseInset) * 1.7320508);
    float rr = u_cornerRounding * inradius * 0.72;
    float dRound = sdEquilateralTriangle(localTri, max(0.5, rEqui - rr * 1.732)) - rr;
    maxEdgeDist = mix(maxEdgeDist, min(maxEdgeDist + rr * 0.35, dRound), u_cornerRounding * 0.75 * (1.0 - clamp(u_connectThreshold * 1.5, 0.0, 0.85)));
  }

  outDist = maxEdgeDist;
  outCol = accumCol / accumW;
}

// Voronoi cellular mosaic with shared-wall dissolution on matching neighbor seeds
void evalVoronoiShape(vec2 gPx, float S, out float outDist, out vec3 outCol) {
  vec2 cell = floor(gPx / S);
  float jitterAmt = mix(0.82, 0.98, u_jitter);

  vec2 bestSeed = vec2(0.0);
  float bestD2 = 1e9;

  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 nc = cell + vec2(float(dx), float(dy));
      vec2 seed = (nc + 0.5 + (hash2(nc) - 0.5) * jitterAmt) * S;
      vec2 d = gPx - seed;
      float d2 = dot(d, d);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestSeed = seed;
      }
    }
  }

  vec3 c0Col = sampleCellColor(bestSeed);
  float htScale = cellScaleFactor(bestSeed, c0Col);
  float gapHalfWidth = S * 0.42 * (1.0 - clamp((1.0 - u_gap) * htScale, 0.15, 1.35));

  float cellDist = -1e5;
  float smoothRound = max(0.001, u_cornerRounding * S * 0.22);
  vec3 accumCol = c0Col;
  float accumW = 1.0;

  for (int dy = -2; dy <= 2; dy++) {
    for (int dx = -2; dx <= 2; dx++) {
      vec2 nc = cell + vec2(float(dx), float(dy));
      vec2 seed = (nc + 0.5 + (hash2(nc) - 0.5) * jitterAmt) * S;
      vec2 delta = seed - bestSeed;
      float len = length(delta);
      if (len > 0.001) {
        vec3 nCol = sampleCellColor(seed);
        float w = connectWeight(c0Col, nCol);
        float wallInset = mix(gapHalfWidth, min(0.0, gapHalfWidth) - S * 0.05, w);
        vec2 mid = 0.5 * (bestSeed + seed);
        float dPlane = dot(gPx - mid, delta / len) + wallInset;
        // Smooth maximum for rounded organic Voronoi corners
        cellDist = -smin(-cellDist, -dPlane, smoothRound * (1.0 - w * 0.8));
        if (w > 0.05) {
          float prox = w * exp(-abs(dot(gPx - mid, delta / len)) / max(2.0, S * 0.35));
          accumCol += nCol * prox;
          accumW += prox;
        }
      }
    }
  }

  outDist = cellDist;
  outCol = accumCol / accumW;
}

vec3 applyOutputColorMode(vec3 col) {
  float y = clamp(luma(col), 0.0, 1.0);
  vec3 res = col;
  if (u_colorMode == 1) {
    res = vec3(y);
  } else if (u_colorMode == 2) {
    res = mix(u_duotoneShadow, u_duotoneHighlight, smoothstep(0.02, 0.98, y));
  } else if (u_colorMode == 3) {
    // Matrix phosphor green
    res = mix(vec3(0.01, 0.05, 0.02), vec3(0.18, 1.0, 0.42), pow(y, 0.88));
  } else if (u_colorMode == 4) {
    // Amber CRT monitor
    res = mix(vec3(0.06, 0.02, 0.0), vec3(1.0, 0.68, 0.12), pow(y, 0.9));
  } else if (u_colorMode == 5) {
    // Thermal infrared map
    vec3 c0 = vec3(0.05, 0.02, 0.22);
    vec3 c1 = vec3(0.58, 0.06, 0.56);
    vec3 c2 = vec3(0.98, 0.38, 0.08);
    vec3 c3 = vec3(0.99, 0.96, 0.55);
    res = y < 0.33
      ? mix(c0, c1, y / 0.33)
      : (y < 0.66 ? mix(c1, c2, (y - 0.33) / 0.33) : mix(c2, c3, (y - 0.66) / 0.34));
  }

  if (u_invert == 1) {
    res = 1.0 - res;
  }
  return clamp(res, 0.0, 1.0);
}

void main() {
  float ux = u_mirrorX == 1 ? (1.0 - v_uv.x) : v_uv.x;
  vec2 rawUv = u_cropOffset + vec2(ux, 1.0 - v_uv.y) * u_cropScale;
  vec3 rawOriginal = texture(u_rawSourceTex, clamp(rawUv, 0.0005, 0.9995)).rgb;

  if (u_blendEnabled == 1) {
    vec2 rawUvB = u_cropOffsetB + vec2(v_uv.x, 1.0 - v_uv.y) * u_cropScaleB;
    vec3 rawB = texture(u_rawSourceTexB, clamp(rawUvB, 0.0005, 0.9995)).rgb;
    rawOriginal = v_uv.x < 0.5 ? rawOriginal : rawB;
    if (u_compareRaw == 1 && abs(v_uv.x - 0.5) * u_resolution.x < 1.5) {
      rawOriginal = vec3(0.898, 1.0, 0.0);
    }
  }

  if (u_compareRaw == 1 || u_mix <= 0.001) {
    outColor = vec4(rawOriginal, 1.0);
    return;
  }

  vec2 screenPx = v_uv * u_resolution;
  vec2 warpedPx = applyPointerWarp(screenPx);
  vec2 gPx = rotate2d(warpedPx - u_resolution * 0.5, u_angleRad);

  float S = max(4.0, u_tileSizePx);
  float d = 0.0;
  vec3 tileCol = vec3(0.0);

  if (u_shape == 2) {
    evalHexShape(gPx, S, d, tileCol);
  } else if (u_shape == 3) {
    evalTriangleShape(gPx, S, d, tileCol);
  } else if (u_shape == 5) {
    evalVoronoiShape(gPx, S, d, tileCol);
  } else {
    evalGridShapes(gPx, S, d, tileCol);
  }

  vec2 warpedUv = clamp(warpedPx / u_resolution, 0.001, 0.999);
  vec3 frostedBlur = texture(u_blurTex, warpedUv).rgb;

  // Softness / Blur controls both internal frosted gradient and outer edge feathering
  tileCol = mix(tileCol, frostedBlur, u_softness * 0.58);
  tileCol = applyOutputColorMode(tileCol);

  float aa = max(0.85, fwidth(d));
  float feather = aa + u_softness * S * 0.38;
  float mask = 1.0 - smoothstep(-feather * 0.45, feather * 0.65, d);

  // Tile Glow (neon edge / halo bloom inspired by asc11.com Border Glow)
  vec3 glowAdd = vec3(0.0);
  if (u_tileGlow > 0.005) {
    float halo = exp(-max(0.0, d) / max(1.5, S * 0.28)) * u_tileGlow;
    float rim = exp(-abs(d) / max(1.0, S * 0.09)) * u_tileGlow * 0.55;
    glowAdd = tileCol * (halo * 0.65 + rim);
  }

  // Grout / Background composition
  vec4 bg;
  if (u_groutMode == 0) {
    bg = vec4(u_groutColor, 1.0);
  } else if (u_groutMode == 1) {
    vec3 bgCol = applyOutputColorMode(frostedBlur * 0.82);
    bg = vec4(bgCol, 1.0);
  } else {
    if (u_previewChecker == 1) {
      vec2 chk = floor(gl_FragCoord.xy / 12.0);
      float c = mod(chk.x + chk.y, 2.0);
      bg = vec4(mix(vec3(0.09), vec3(0.15), c), 1.0);
    } else {
      bg = vec4(0.0, 0.0, 0.0, 0.0);
    }
  }

  vec3 compRgb;
  float compAlpha;
  if (u_groutMode == 2 && u_previewChecker == 0) {
    // Premultiplied-free straight alpha for clean transparent PNG export
    compAlpha = clamp(mask + length(glowAdd) * 0.35, 0.0, 1.0);
    compRgb = clamp(tileCol + glowAdd, 0.0, 1.0);
  } else {
    compRgb = clamp(mix(bg.rgb, tileCol, mask) + glowAdd * (1.0 - mask * 0.35), 0.0, 1.0);
    compAlpha = 1.0;
  }

  // Vignette
  if (u_vignette > 0.005) {
    vec2 centered = v_uv - 0.5;
    float vig = 1.0 - dot(centered, centered) * u_vignette * 2.1;
    compRgb *= clamp(vig, 0.0, 1.0);
  }

  // Global Original <-> Mosaic Mix
  if (u_mix < 0.999) {
    compRgb = mix(rawOriginal, compRgb, u_mix);
    compAlpha = mix(1.0, compAlpha, u_mix);
  }

  outColor = vec4(compRgb, compAlpha);
}
`;
