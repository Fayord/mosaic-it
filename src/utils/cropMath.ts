import type { AspectRatioId } from "../engine/types";

export interface CropRect {
  /** Normalized UV offset and scale inside source texture (0..1) */
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  /** Output pixel dimensions capped to maxEdge */
  outputWidth: number;
  outputHeight: number;
}

const ASPECT_RATIO_VALUES: Record<Exclude<AspectRatioId, "original">, number> = {
  "16:9": 16 / 9,
  "4:3": 4 / 3,
  "1:1": 1,
  "3:4": 3 / 4,
  "9:16": 9 / 16,
};

export function computeAspectCrop(
  sourceWidth: number,
  sourceHeight: number,
  aspectRatio: AspectRatioId,
  maxEdge = 1600,
): CropRect {
  const safeW = Math.max(1, sourceWidth);
  const safeH = Math.max(1, sourceHeight);
  const sourceAspect = safeW / safeH;
  const targetAspect =
    aspectRatio === "original" ? sourceAspect : ASPECT_RATIO_VALUES[aspectRatio];

  let scaleX = 1;
  let scaleY = 1;
  let croppedW = safeW;
  let croppedH = safeH;

  if (Math.abs(sourceAspect - targetAspect) > 1e-4) {
    if (sourceAspect > targetAspect) {
      // Source is wider than target -> crop left/right
      scaleX = targetAspect / sourceAspect;
      croppedW = safeH * targetAspect;
    } else {
      // Source is taller than target -> crop top/bottom
      scaleY = sourceAspect / targetAspect;
      croppedH = safeW / targetAspect;
    }
  }

  const offsetX = (1 - scaleX) * 0.5;
  const offsetY = (1 - scaleY) * 0.5;

  const longest = Math.max(croppedW, croppedH);
  const downscale = longest > maxEdge ? maxEdge / longest : 1;

  const outputWidth = Math.max(2, Math.round(croppedW * downscale));
  const outputHeight = Math.max(2, Math.round(croppedH * downscale));

  return {
    offsetX,
    offsetY,
    scaleX,
    scaleY,
    outputWidth,
    outputHeight,
  };
}

export function computeCropToNumericAspect(
  sourceWidth: number,
  sourceHeight: number,
  targetAspect: number,
): { offsetX: number; offsetY: number; scaleX: number; scaleY: number } {
  const safeW = Math.max(1, sourceWidth);
  const safeH = Math.max(1, sourceHeight);
  const sourceAspect = safeW / safeH;
  const safeTarget = Math.max(0.05, targetAspect);

  let scaleX = 1;
  let scaleY = 1;
  if (Math.abs(sourceAspect - safeTarget) > 1e-4) {
    if (sourceAspect > safeTarget) {
      scaleX = safeTarget / sourceAspect;
    } else {
      scaleY = sourceAspect / safeTarget;
    }
  }
  return {
    offsetX: (1 - scaleX) * 0.5,
    offsetY: (1 - scaleY) * 0.5,
    scaleX,
    scaleY,
  };
}

export function hexToRgbNormalized(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, "");
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  }
  if (cleaned.length >= 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  }
  return [0.03, 0.03, 0.03];
}
