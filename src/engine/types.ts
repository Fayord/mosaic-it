export type TileShape =
  | "square"
  | "circle"
  | "hex"
  | "triangle"
  | "diamond"
  | "voronoi"
  | "cross"
  | "pill";

export type AspectRatioId = "original" | "16:9" | "4:3" | "1:1" | "3:4" | "9:16";

export type GroutMode = "solid" | "blurred" | "transparent";

export type ColorMode =
  | "full"
  | "grayscale"
  | "duotone"
  | "matrix"
  | "amber"
  | "thermal";

export type InteractionMode = "off" | "push" | "attract";

export type BlendMergeStyle = "halftone" | "split" | "blend";

export type BlendBorderMode =
  | "straight"
  | "random-steps"
  | "organic-noise"
  | "wave"
  | "radial"
  | "luminance";

export interface MosaicGeometryParams {
  shape: TileShape;
  /** Reference tile size in px on a 1000px short-edge canvas (6..96) */
  tileSize: number;
  /** -0.35 (overlap) .. 0 (flush) .. +0.55 (wide gap) */
  gap: number;
  /** 0 (isolated) .. 0.65 (strong neighbor color-similarity fusion) */
  connectThreshold: number;
  /** 0 (crisp hard mosaic) .. 1 (feathered frosted mosaic blur) */
  softness: number;
  /** 0 (sharp corners) .. 1 (rounded/pill corners) */
  cornerRounding: number;
  /** -1 (bright grows) .. 0 (uniform) .. +1 (dark ink grows) */
  halftoneScale: number;
  /** -45 .. +45 degrees */
  angle: number;
  /** 0 .. 1 organic cell jitter */
  jitter: number;
}

export interface GroutParams {
  mode: GroutMode;
  color: string;
  blurStrength: number;
}

export interface ColorFilterParams {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  hueShift: number;
  /** 2..32 where 32 = continuous (off) and 2..16 = quantized levels */
  colorLevels: number;
  colorMode: ColorMode;
  duotoneShadow: string;
  duotoneHighlight: string;
  invert: boolean;
  tileGlow: number;
  vignette: number;
  /** 0 = original image, 1 = full mosaic */
  mix: number;
}

export interface InteractionParams {
  mode: InteractionMode;
  strength: number;
  radius: number;
}

export interface DualBlendParams {
  enabled: boolean;
  mergeStyle: BlendMergeStyle;
  borderMode: BlendBorderMode;
  /** 0..1 borderline position (0.5 = centered 50/50) */
  position: number;
  /** 0..1 transition / halftone spread width (0 = sharp cut, 1 = full-image weave) */
  feather: number;
  /** -180..+180 degrees borderline angle */
  angle: number;
  /** 0..1 amplitude of random steps / organic noise / wave contour */
  randomness: number;
  /** Deterministic random seed (0..999) for random borderlines */
  seed: number;
}

export interface StudioParams {
  aspectRatio: AspectRatioId;
  mosaic: MosaicGeometryParams;
  grout: GroutParams;
  color: ColorFilterParams;
  interaction: InteractionParams;
  blend: DualBlendParams;
}

export interface TelemetryStats {
  fps: number;
  tilesEstimate: number;
  outputWidth: number;
  outputHeight: number;
}

export const DEFAULT_STUDIO_PARAMS: StudioParams = {
  aspectRatio: "original",
  mosaic: {
    shape: "square",
    tileSize: 22,
    gap: 0.14,
    connectThreshold: 0.18,
    softness: 0.08,
    cornerRounding: 0.25,
    halftoneScale: 0,
    angle: 0,
    jitter: 0,
  },
  grout: {
    mode: "solid",
    color: "#080808",
    blurStrength: 0.65,
  },
  color: {
    brightness: 0,
    contrast: 1.08,
    saturation: 1.1,
    warmth: 0,
    hueShift: 0,
    colorLevels: 32,
    colorMode: "full",
    duotoneShadow: "#0c1026",
    duotoneHighlight: "#e5ff00",
    invert: false,
    tileGlow: 0,
    vignette: 0.12,
    mix: 1,
  },
  interaction: {
    mode: "off",
    strength: 0.45,
    radius: 0.22,
  },
  blend: {
    enabled: false,
    mergeStyle: "halftone",
    borderMode: "straight",
    position: 0.5,
    feather: 0.32,
    angle: 0,
    randomness: 0.45,
    seed: 42,
  },
};
