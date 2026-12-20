import { describe, expect, it } from "vitest";
import { generateRandomStudioParams, STUDIO_PRESETS } from "../src/data/presets";
import { SAMPLE_ASSETS } from "../src/data/sampleAssets";
import { DEFAULT_STUDIO_PARAMS } from "../src/engine/types";
import {
  computeAspectCrop,
  computeCropToNumericAspect,
  hexToRgbNormalized,
} from "../src/utils/cropMath";

describe("computeAspectCrop", () => {
  it("preserves original aspect ratio and caps maxEdge cleanly", () => {
    const crop = computeAspectCrop(3000, 4000, "original", 2000);
    expect(crop.offsetX).toBeCloseTo(0, 5);
    expect(crop.offsetY).toBeCloseTo(0, 5);
    expect(crop.scaleX).toBeCloseTo(1, 5);
    expect(crop.scaleY).toBeCloseTo(1, 5);
    expect(crop.outputHeight).toBe(2000);
    expect(crop.outputWidth).toBe(1500);
  });

  it("crops wide source horizontally for 9:16 mobile portrait", () => {
    const crop = computeAspectCrop(1920, 1080, "9:16", 1600);
    expect(crop.scaleY).toBeCloseTo(1, 5);
    expect(crop.scaleX).toBeLessThan(0.4);
    expect(crop.offsetX).toBeGreaterThan(0.3);
    expect(crop.outputWidth / crop.outputHeight).toBeCloseTo(9 / 16, 2);
  });

  it("crops tall source vertically for 16:9 widescreen", () => {
    const crop = computeAspectCrop(1080, 1350, "16:9", 1600);
    expect(crop.scaleX).toBeCloseTo(1, 5);
    expect(crop.scaleY).toBeLessThan(0.6);
    expect(crop.offsetY).toBeGreaterThan(0.2);
    expect(crop.outputWidth / crop.outputHeight).toBeCloseTo(16 / 9, 2);
  });
});

describe("hexToRgbNormalized", () => {
  it("parses 6-digit and 3-digit hex colors", () => {
    expect(hexToRgbNormalized("#e5ff00")).toEqual([229 / 255, 1, 0]);
    expect(hexToRgbNormalized("#fff")).toEqual([1, 1, 1]);
    expect(hexToRgbNormalized("#000000")).toEqual([0, 0, 0]);
  });
});

describe("STUDIO_PRESETS and randomizer", () => {
  it("provides 8 presets that preserve active aspect ratio", () => {
    expect(STUDIO_PRESETS).toHaveLength(8);
    for (const preset of STUDIO_PRESETS) {
      const applied = preset.apply("9:16");
      expect(applied.aspectRatio).toBe("9:16");
      expect(applied.mosaic.tileSize).toBeGreaterThanOrEqual(6);
      expect(applied.mosaic.tileSize).toBeLessThanOrEqual(96);
    }
  });

  it("generates bounded parameters across 100 random rolls", () => {
    for (let i = 0; i < 100; i++) {
      const p = generateRandomStudioParams("1:1", {
        mode: "push",
        strength: 0.5,
        radius: 0.2,
      });
      expect(p.aspectRatio).toBe("1:1");
      expect(p.interaction.mode).toBe("push");
      expect(p.mosaic.tileSize).toBeGreaterThanOrEqual(14);
      expect(p.mosaic.tileSize).toBeLessThanOrEqual(42);
      expect(p.mosaic.gap).toBeGreaterThanOrEqual(-0.35);
      expect(p.mosaic.gap).toBeLessThanOrEqual(0.5);
      expect(p.mosaic.connectThreshold).toBeGreaterThanOrEqual(0);
      expect(p.mosaic.connectThreshold).toBeLessThanOrEqual(0.6);
      expect(p.color.colorLevels).toBeGreaterThanOrEqual(2);
      expect(p.color.colorLevels).toBeLessThanOrEqual(32);
    }
  });

  it("defines 6 built-in starter artworks", () => {
    expect(SAMPLE_ASSETS).toHaveLength(6);
  });

  it("crops secondary v2 source cleanly to match primary output aspect", () => {
    const cropB = computeCropToNumericAspect(1920, 1080, 1080 / 1350);
    expect(cropB.scaleY).toBeCloseTo(1, 5);
    expect(cropB.scaleX).toBeCloseTo((1080 / 1350) / (1920 / 1080), 4);
    expect(cropB.offsetX).toBeGreaterThan(0.25);
  });

  it("preserves active v2 blend state across presets and randomizes borderlines when enabled", () => {
    const activeBlend = {
      ...DEFAULT_STUDIO_PARAMS.blend,
      enabled: true,
      borderMode: "random-steps" as const,
      mergeStyle: "halftone" as const,
    };
    const presetApplied = STUDIO_PRESETS[2].apply("1:1", activeBlend);
    expect(presetApplied.blend.enabled).toBe(true);
    expect(presetApplied.blend.borderMode).toBe("random-steps");

    const rand = generateRandomStudioParams(
      "1:1",
      DEFAULT_STUDIO_PARAMS.interaction,
      activeBlend,
    );
    expect(rand.blend.enabled).toBe(true);
    expect(rand.blend.position).toBeGreaterThanOrEqual(0.32);
    expect(rand.blend.position).toBeLessThanOrEqual(0.68);
  });
});
