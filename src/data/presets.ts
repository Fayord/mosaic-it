import {
  DEFAULT_STUDIO_PARAMS,
  type AspectRatioId,
  type BlendBorderMode,
  type BlendMergeStyle,
  type ColorMode,
  type DualBlendParams,
  type GroutMode,
  type StudioParams,
  type TileShape,
} from "../engine/types";

export interface StudioPreset {
  id: string;
  name: string;
  subtitle: string;
  apply: (currentAspect: AspectRatioId, currentBlend?: DualBlendParams) => StudioParams;
}

function withBlend(base: StudioParams, currentBlend?: DualBlendParams): StudioParams {
  if (!currentBlend) return base;
  return { ...base, blend: { ...currentBlend } };
}

export const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: "original-mosaic",
    name: "Studio Default",
    subtitle: "Balanced tiles + light fusion",
    apply: (aspectRatio, blend) =>
      withBlend(
        {
          ...structuredClone(DEFAULT_STUDIO_PARAMS),
          aspectRatio,
        },
        blend,
      ),
  },
  {
    id: "gooey-dots",
    name: "Gooey Dots",
    subtitle: "Liquid pill-connected circles",
    apply: (aspectRatio, blend) =>
      withBlend(
        {
          ...structuredClone(DEFAULT_STUDIO_PARAMS),
          aspectRatio,
          mosaic: {
            shape: "circle",
            tileSize: 24,
            gap: 0.24,
            connectThreshold: 0.34,
            softness: 0.06,
            cornerRounding: 1,
            halftoneScale: -0.25,
            angle: 0,
            jitter: 0,
          },
          grout: {
            mode: "solid",
            color: "#080808",
            blurStrength: 0.6,
          },
          color: {
            ...DEFAULT_STUDIO_PARAMS.color,
            contrast: 1.18,
            saturation: 1.25,
            colorLevels: 12,
          },
        },
        blend,
      ),
  },
  {
    id: "tetris-blocks",
    name: "Tetris Clusters",
    subtitle: "Crisp merged polyomino blocks",
    apply: (aspectRatio, blend) =>
      withBlend(
        {
          ...structuredClone(DEFAULT_STUDIO_PARAMS),
          aspectRatio,
          mosaic: {
            shape: "square",
            tileSize: 26,
            gap: 0.2,
            connectThreshold: 0.28,
            softness: 0.02,
            cornerRounding: 0.12,
            halftoneScale: 0,
            angle: 0,
            jitter: 0,
          },
          grout: {
            mode: "solid",
            color: "#0a0a0a",
            blurStrength: 0.5,
          },
          color: {
            ...DEFAULT_STUDIO_PARAMS.color,
            contrast: 1.16,
            saturation: 1.2,
            colorLevels: 7,
          },
        },
        blend,
      ),
  },
  {
    id: "frosted-hex",
    name: "Frosted Honeycomb",
    subtitle: "Soft hex blur over blurred glass",
    apply: (aspectRatio, blend) =>
      withBlend(
        {
          ...structuredClone(DEFAULT_STUDIO_PARAMS),
          aspectRatio,
          mosaic: {
            shape: "hex",
            tileSize: 28,
            gap: 0.18,
            connectThreshold: 0.24,
            softness: 0.38,
            cornerRounding: 0.35,
            halftoneScale: 0,
            angle: 0,
            jitter: 0,
          },
          grout: {
            mode: "blurred",
            color: "#080808",
            blurStrength: 0.85,
          },
          color: {
            ...DEFAULT_STUDIO_PARAMS.color,
            saturation: 1.18,
            vignette: 0.2,
          },
        },
        blend,
      ),
  },
  {
    id: "cyber-duotone",
    name: "Volt Cross Grid",
    subtitle: "asc11-style neon cross circuits",
    apply: (aspectRatio, blend) =>
      withBlend(
        {
          ...structuredClone(DEFAULT_STUDIO_PARAMS),
          aspectRatio,
          mosaic: {
            shape: "cross",
            tileSize: 22,
            gap: 0.16,
            connectThreshold: 0.26,
            softness: 0.04,
            cornerRounding: 0.2,
            halftoneScale: -0.45,
            angle: 0,
            jitter: 0,
          },
          grout: {
            mode: "solid",
            color: "#06080f",
            blurStrength: 0.5,
          },
          color: {
            ...DEFAULT_STUDIO_PARAMS.color,
            contrast: 1.28,
            colorLevels: 8,
            colorMode: "duotone",
            duotoneShadow: "#090f26",
            duotoneHighlight: "#e5ff00",
            tileGlow: 0.48,
            vignette: 0.25,
          },
        },
        blend,
      ),
  },
  {
    id: "retro-8bit",
    name: "8-Bit Quantized",
    subtitle: "Tight low-palette pixel mosaic",
    apply: (aspectRatio, blend) =>
      withBlend(
        {
          ...structuredClone(DEFAULT_STUDIO_PARAMS),
          aspectRatio,
          mosaic: {
            shape: "square",
            tileSize: 16,
            gap: 0.06,
            connectThreshold: 0.12,
            softness: 0,
            cornerRounding: 0,
            halftoneScale: 0,
            angle: 0,
            jitter: 0,
          },
          grout: {
            mode: "solid",
            color: "#050505",
            blurStrength: 0.5,
          },
          color: {
            ...DEFAULT_STUDIO_PARAMS.color,
            contrast: 1.22,
            saturation: 1.35,
            colorLevels: 5,
          },
        },
        blend,
      ),
  },
  {
    id: "thermal-halftone",
    name: "Thermal Halftone",
    subtitle: "Luminance-scaled infrared dots",
    apply: (aspectRatio, blend) =>
      withBlend(
        {
          ...structuredClone(DEFAULT_STUDIO_PARAMS),
          aspectRatio,
          mosaic: {
            shape: "circle",
            tileSize: 20,
            gap: 0.12,
            connectThreshold: 0.16,
            softness: 0.05,
            cornerRounding: 1,
            halftoneScale: -0.75,
            angle: 15,
            jitter: 0,
          },
          grout: {
            mode: "solid",
            color: "#070412",
            blurStrength: 0.5,
          },
          color: {
            ...DEFAULT_STUDIO_PARAMS.color,
            contrast: 1.15,
            colorMode: "thermal",
            tileGlow: 0.25,
          },
        },
        blend,
      ),
  },
  {
    id: "stained-voronoi",
    name: "Stained Voronoi",
    subtitle: "Organic cellular fusion",
    apply: (aspectRatio, blend) =>
      withBlend(
        {
          ...structuredClone(DEFAULT_STUDIO_PARAMS),
          aspectRatio,
          mosaic: {
            shape: "voronoi",
            tileSize: 30,
            gap: 0.18,
            connectThreshold: 0.22,
            softness: 0.1,
            cornerRounding: 0.42,
            halftoneScale: 0,
            angle: 0,
            jitter: 0.9,
          },
          grout: {
            mode: "solid",
            color: "#09090b",
            blurStrength: 0.7,
          },
          color: {
            ...DEFAULT_STUDIO_PARAMS.color,
            contrast: 1.14,
            saturation: 1.22,
            colorLevels: 14,
          },
        },
        blend,
      ),
  },
];

const SHAPES: TileShape[] = [
  "square",
  "circle",
  "hex",
  "triangle",
  "diamond",
  "voronoi",
  "cross",
  "pill",
];

const COLOR_MODES: ColorMode[] = [
  "full",
  "full",
  "full",
  "duotone",
  "grayscale",
  "matrix",
  "amber",
  "thermal",
];

const DUOTONE_PAIRS: Array<[string, string]> = [
  ["#0a0f2c", "#e5ff00"],
  ["#160729", "#00f5d4"],
  ["#1f0812", "#ff6b35"],
  ["#081c15", "#95d5b2"],
  ["#101218", "#f4f4f2"],
];

const BORDER_MODES: BlendBorderMode[] = [
  "straight",
  "random-steps",
  "organic-noise",
  "wave",
  "radial",
  "luminance",
];

const MERGE_STYLES: BlendMergeStyle[] = ["halftone", "split", "blend"];

function randBetween(min: number, max: number, step = 0.01): number {
  const raw = min + Math.random() * (max - min);
  return Math.round(raw / step) * step;
}

export function generateRandomStudioParams(
  currentAspect: AspectRatioId,
  currentInteraction = DEFAULT_STUDIO_PARAMS.interaction,
  currentBlend = DEFAULT_STUDIO_PARAMS.blend,
): StudioParams {
  const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  const colorMode = COLOR_MODES[Math.floor(Math.random() * COLOR_MODES.length)];
  const pair = DUOTONE_PAIRS[Math.floor(Math.random() * DUOTONE_PAIRS.length)];
  const groutModes: GroutMode[] = ["solid", "solid", "blurred"];
  const groutMode = groutModes[Math.floor(Math.random() * groutModes.length)];
  const quantizeRoll = Math.random();
  const colorLevels = quantizeRoll < 0.45 ? Math.floor(randBetween(4, 14, 1)) : 32;

  const nextBlend: DualBlendParams = currentBlend.enabled
    ? {
        enabled: true,
        mergeStyle: MERGE_STYLES[Math.floor(Math.random() * MERGE_STYLES.length)],
        borderMode: BORDER_MODES[Math.floor(Math.random() * BORDER_MODES.length)],
        position: Number(randBetween(0.32, 0.68, 0.02).toFixed(2)),
        feather: Number(randBetween(0.12, 0.65, 0.02).toFixed(2)),
        angle: Math.round(randBetween(-90, 90, 15)),
        randomness: Number(randBetween(0.25, 0.85, 0.05).toFixed(2)),
        seed: Math.floor(Math.random() * 900) + 1,
      }
    : { ...currentBlend };

  return {
    aspectRatio: currentAspect,
    mosaic: {
      shape,
      tileSize: Math.round(randBetween(14, 42, 1)),
      gap: Number(randBetween(-0.08, 0.32, 0.02).toFixed(2)),
      connectThreshold: Number(randBetween(0.05, 0.42, 0.02).toFixed(2)),
      softness: Number(randBetween(0, 0.42, 0.02).toFixed(2)),
      cornerRounding: Number(randBetween(0, 0.9, 0.05).toFixed(2)),
      halftoneScale:
        Math.random() < 0.45 ? Number(randBetween(-0.75, 0.75, 0.05).toFixed(2)) : 0,
      angle: Math.random() < 0.35 ? Math.round(randBetween(-30, 30, 5)) : 0,
      jitter:
        shape === "voronoi"
          ? Number(randBetween(0.65, 1, 0.05).toFixed(2))
          : Math.random() < 0.3
            ? Number(randBetween(0.05, 0.4, 0.05).toFixed(2))
            : 0,
    },
    grout: {
      mode: groutMode,
      color: "#080808",
      blurStrength: Number(randBetween(0.45, 0.9, 0.05).toFixed(2)),
    },
    color: {
      brightness: Number(randBetween(-0.06, 0.08, 0.02).toFixed(2)),
      contrast: Number(randBetween(0.95, 1.32, 0.02).toFixed(2)),
      saturation: Number(randBetween(0.85, 1.45, 0.05).toFixed(2)),
      warmth: Number(randBetween(-0.2, 0.2, 0.05).toFixed(2)),
      hueShift: colorMode === "full" && Math.random() < 0.25 ? Math.round(randBetween(-60, 60, 5)) : 0,
      colorLevels,
      colorMode,
      duotoneShadow: pair[0],
      duotoneHighlight: pair[1],
      invert: false,
      tileGlow: Math.random() < 0.4 ? Number(randBetween(0.12, 0.55, 0.05).toFixed(2)) : 0,
      vignette: Number(randBetween(0.05, 0.3, 0.05).toFixed(2)),
      mix: 1,
    },
    interaction: { ...currentInteraction },
    blend: nextBlend,
  };
}
