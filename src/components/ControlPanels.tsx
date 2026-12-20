import React from "react";
import { Camera, FolderOpen, Images, Layers, Video, VideoOff } from "lucide-react";
import {
  DEFAULT_STUDIO_PARAMS,
  type ColorMode,
  type GroutMode,
  type InteractionMode,
  type StudioParams,
  type TileShape,
} from "../engine/types";
import type { ActiveSourceKind, CameraQuality } from "../hooks/useImageSource";
import { SliderRow } from "./SliderRow";

export type MobileTabId = "style" | "connect" | "color" | "fx";

interface ShapeItem {
  id: TileShape;
  label: string;
  glyph: React.ReactNode;
}

const SHAPE_ITEMS: ShapeItem[] = [
  {
    id: "square",
    label: "Square",
    glyph: (
      <svg viewBox="0 0 20 20" className="w-4 h-4 fill-current">
        <rect x="3.5" y="3.5" width="13" height="13" rx="1.5" />
      </svg>
    ),
  },
  {
    id: "circle",
    label: "Circle",
    glyph: (
      <svg viewBox="0 0 20 20" className="w-4 h-4 fill-current">
        <circle cx="10" cy="10" r="6.5" />
      </svg>
    ),
  },
  {
    id: "hex",
    label: "Hexagon",
    glyph: (
      <svg viewBox="0 0 20 20" className="w-4 h-4 fill-current">
        <polygon points="10,2.5 16.5,6.2 16.5,13.8 10,17.5 3.5,13.8 3.5,6.2" />
      </svg>
    ),
  },
  {
    id: "triangle",
    label: "Triangle",
    glyph: (
      <svg viewBox="0 0 20 20" className="w-4 h-4 fill-current">
        <polygon points="10,3 17.5,16.5 2.5,16.5" />
      </svg>
    ),
  },
  {
    id: "diamond",
    label: "Diamond",
    glyph: (
      <svg viewBox="0 0 20 20" className="w-4 h-4 fill-current">
        <polygon points="10,2.5 17.5,10 10,17.5 2.5,10" />
      </svg>
    ),
  },
  {
    id: "voronoi",
    label: "Voronoi",
    glyph: (
      <svg viewBox="0 0 20 20" className="w-4 h-4 stroke-current fill-none" strokeWidth="1.7">
        <polygon points="3,4 11,3 17,8 15,16 6,17 2.5,11" />
        <line x1="11" y1="3" x2="9" y2="10" />
        <line x1="9" y1="10" x2="17" y2="8" />
        <line x1="9" y1="10" x2="6" y2="17" />
      </svg>
    ),
  },
  {
    id: "cross",
    label: "Dot Cross",
    glyph: (
      <svg viewBox="0 0 20 20" className="w-4 h-4 fill-current">
        <path d="M8 3h4v5h5v4h-5v5H8v-5H3V8h5V3z" />
      </svg>
    ),
  },
  {
    id: "pill",
    label: "Pill Line",
    glyph: (
      <svg viewBox="0 0 20 20" className="w-4 h-4 fill-current">
        <rect x="2.5" y="4.5" width="15" height="3.2" rx="1.6" />
        <rect x="2.5" y="9.2" width="11" height="3.2" rx="1.6" />
        <rect x="6.5" y="13.8" width="11" height="3.2" rx="1.6" />
      </svg>
    ),
  },
];

const COLOR_MODES: Array<{ id: ColorMode; label: string }> = [
  { id: "full", label: "Full Color" },
  { id: "duotone", label: "Duotone" },
  { id: "grayscale", label: "Mono" },
  { id: "matrix", label: "Matrix" },
  { id: "amber", label: "Amber" },
  { id: "thermal", label: "Thermal" },
];

const GROUT_MODES: Array<{ id: GroutMode; label: string }> = [
  { id: "solid", label: "Solid" },
  { id: "blurred", label: "Frosted" },
  { id: "transparent", label: "Alpha" },
];

const INTERACT_MODES: Array<{ id: InteractionMode; label: string }> = [
  { id: "off", label: "Off" },
  { id: "push", label: "Push" },
  { id: "attract", label: "Attract" },
];

interface ControlPanelsProps {
  params: StudioParams;
  onChange: (updater: (prev: StudioParams) => StudioParams) => void;
  sourceKind: ActiveSourceKind;
  cameraQuality: CameraQuality;
  isStartingCamera: boolean;
  onOpenLibrary: () => void;
  onTriggerUpload: () => void;
  onTriggerCameraSnap: () => void;
  onToggleLiveCam: () => void;
  onChangeCameraQuality: (q: CameraQuality) => void;
  mobileTab?: MobileTabId;
}

export const ControlPanels: React.FC<ControlPanelsProps> = ({
  params,
  onChange,
  sourceKind,
  cameraQuality,
  isStartingCamera,
  onOpenLibrary,
  onTriggerUpload,
  onTriggerCameraSnap,
  onToggleLiveCam,
  onChangeCameraQuality,
  mobileTab,
}) => {
  const showStyle = !mobileTab || mobileTab === "style";
  const showConnect = !mobileTab || mobileTab === "connect";
  const showColor = !mobileTab || mobileTab === "color";
  const showFx = !mobileTab || mobileTab === "fx";

  const def = DEFAULT_STUDIO_PARAMS;

  return (
    <div className="divide-y divide-[var(--border-grid)] text-[12px]">
      {/* SOURCE & SHAPE GRID */}
      {showStyle && (
        <div className="p-3 space-y-3">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-[var(--ink-primary)]">Image source</span>
              <button
                type="button"
                onClick={onOpenLibrary}
                className="flex items-center gap-1 text-[11px] font-mono-tech text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <Images className="w-3.5 h-3.5" />
                <span>STARTER GALLERY</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={onTriggerUpload}
                className="flex items-center justify-center gap-1.5 py-2 px-2 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[11px] font-mono-tech cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span>STORAGE</span>
              </button>
              <button
                type="button"
                onClick={onTriggerCameraSnap}
                className="flex items-center justify-center gap-1.5 py-2 px-2 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[11px] font-mono-tech cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span>SNAP CAM</span>
              </button>
              <button
                type="button"
                disabled={isStartingCamera}
                onClick={onToggleLiveCam}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 border text-[11px] font-mono-tech cursor-pointer ${
                  sourceKind === "camera-live"
                    ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                    : "border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--ink-primary)]"
                }`}
              >
                {sourceKind === "camera-live" ? (
                  <>
                    <VideoOff className="w-3.5 h-3.5 shrink-0" />
                    <span>STOP CAM</span>
                  </>
                ) : (
                  <>
                    <Video className="w-3.5 h-3.5 shrink-0" />
                    <span>{isStartingCamera ? "WAIT..." : "LIVE CAM"}</span>
                  </>
                )}
              </button>
            </div>

            {sourceKind === "camera-live" && (
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="text-[var(--ink-muted)]">Live capture quality</span>
                <div className="flex gap-1 font-mono-tech">
                  {([360, 720, 1080] as CameraQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onChangeCameraQuality(q)}
                      className={`px-2 py-0.5 border cursor-pointer ${
                        cameraQuality === q
                          ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                          : "border-[var(--border-grid)] text-[var(--ink-muted)]"
                      }`}
                    >
                      {q}p
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-[var(--ink-primary)]">Mosaic shape</span>
              <span className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                8 STYLES
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {SHAPE_ITEMS.map((item) => {
                const active = params.mosaic.shape === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        mosaic: { ...p.mosaic, shape: item.id },
                      }))
                    }
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1 border text-[11px] transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                        : "bg-[var(--bg-elevated)] text-[var(--ink-primary)] border-[var(--border-grid)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    {item.glyph}
                    <span className="truncate max-w-full text-[10px]">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick primary size slider right under shapes on mobile Style tab */}
          {mobileTab === "style" && (
            <div className="pt-1">
              <SliderRow
                label="Tile size"
                value={params.mosaic.tileSize}
                defaultValue={def.mosaic.tileSize}
                min={6}
                max={80}
                step={1}
                formatValue={(v) => `${Math.round(v)}px`}
                onChange={(v) =>
                  onChange((p) => ({ ...p, mosaic: { ...p.mosaic, tileSize: v } }))
                }
              />
              <SliderRow
                label="Softness / blur"
                value={params.mosaic.softness}
                defaultValue={def.mosaic.softness}
                min={0}
                max={1}
                step={0.02}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onChange((p) => ({ ...p, mosaic: { ...p.mosaic, softness: v } }))
                }
              />
            </div>
          )}
        </div>
      )}

      {/* TILE CONNECTION, GEOMETRY & GROUT */}
      {showConnect && (
        <div className="p-3 space-y-2">
          <div className="flex items-center justify-between mb-1">
            <span className="font-medium text-[var(--ink-primary)]">
              Tile connection & geometry
            </span>
          </div>

          <SliderRow
            label="Tile size"
            value={params.mosaic.tileSize}
            defaultValue={def.mosaic.tileSize}
            min={6}
            max={80}
            step={1}
            formatValue={(v) => `${Math.round(v)}px`}
            onChange={(v) =>
              onChange((p) => ({ ...p, mosaic: { ...p.mosaic, tileSize: v } }))
            }
          />

          <SliderRow
            label="Gap / overlap"
            value={params.mosaic.gap}
            defaultValue={def.mosaic.gap}
            min={-0.35}
            max={0.5}
            step={0.01}
            formatValue={(v) =>
              Math.abs(v) < 0.01
                ? "0.00 Flush"
                : v < 0
                  ? `${v.toFixed(2)} Overlap`
                  : `+${v.toFixed(2)} Gap`
            }
            onChange={(v) =>
              onChange((p) => ({ ...p, mosaic: { ...p.mosaic, gap: v } }))
            }
          />

          <SliderRow
            label="Connect similar tiles"
            value={params.mosaic.connectThreshold}
            defaultValue={def.mosaic.connectThreshold}
            min={0}
            max={0.6}
            step={0.01}
            formatValue={(v) => (v <= 0.005 ? "Isolated" : `${Math.round((v / 0.6) * 100)}%`)}
            onChange={(v) =>
              onChange((p) => ({ ...p, mosaic: { ...p.mosaic, connectThreshold: v } }))
            }
          />

          <SliderRow
            label="Softness / blur"
            value={params.mosaic.softness}
            defaultValue={def.mosaic.softness}
            min={0}
            max={1}
            step={0.02}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) =>
              onChange((p) => ({ ...p, mosaic: { ...p.mosaic, softness: v } }))
            }
          />

          <SliderRow
            label="Corner rounding"
            value={params.mosaic.cornerRounding}
            defaultValue={def.mosaic.cornerRounding}
            min={0}
            max={1}
            step={0.02}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) =>
              onChange((p) => ({ ...p, mosaic: { ...p.mosaic, cornerRounding: v } }))
            }
          />

          <SliderRow
            label="Halftone luminance scale"
            value={params.mosaic.halftoneScale}
            defaultValue={def.mosaic.halftoneScale}
            min={-1}
            max={1}
            step={0.05}
            formatValue={(v) =>
              Math.abs(v) < 0.03
                ? "Uniform"
                : v < 0
                  ? `Bright +${Math.round(Math.abs(v) * 100)}%`
                  : `Dark +${Math.round(v * 100)}%`
            }
            onChange={(v) =>
              onChange((p) => ({ ...p, mosaic: { ...p.mosaic, halftoneScale: v } }))
            }
          />

          <SliderRow
            label="Grid angle"
            value={params.mosaic.angle}
            defaultValue={def.mosaic.angle}
            min={-45}
            max={45}
            step={1}
            formatValue={(v) => `${Math.round(v)}°`}
            onChange={(v) =>
              onChange((p) => ({ ...p, mosaic: { ...p.mosaic, angle: v } }))
            }
          />

          <SliderRow
            label="Organic jitter"
            value={params.mosaic.jitter}
            defaultValue={def.mosaic.jitter}
            min={0}
            max={1}
            step={0.02}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) =>
              onChange((p) => ({ ...p, mosaic: { ...p.mosaic, jitter: v } }))
            }
          />

          {/* Grout / Separation Background Mode */}
          <div className="pt-2 border-t border-[var(--border-grid)]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[var(--ink-primary)]">Gap background</span>
              <div className="flex gap-1 font-mono-tech text-[10px]">
                {GROUT_MODES.map((gm) => (
                  <button
                    key={gm.id}
                    type="button"
                    onClick={() =>
                      onChange((p) => ({ ...p, grout: { ...p.grout, mode: gm.id } }))
                    }
                    className={`px-2 py-0.5 border cursor-pointer ${
                      params.grout.mode === gm.id
                        ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                        : "border-[var(--border-grid)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {gm.label}
                  </button>
                ))}
              </div>
            </div>

            {params.grout.mode === "solid" && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  {["#080808", "#181c28", "#f4f4f2", "#e5ff00"].map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Set gap color ${swatch}`}
                      onClick={() =>
                        onChange((p) => ({ ...p, grout: { ...p.grout, color: swatch } }))
                      }
                      style={{ backgroundColor: swatch }}
                      className={`w-5 h-5 border cursor-pointer ${
                        params.grout.color.toLowerCase() === swatch
                          ? "border-[var(--accent-volt)] ring-1 ring-[var(--accent-volt)]"
                          : "border-[var(--border-grid)]"
                      }`}
                    />
                  ))}
                </div>
                <label className="flex items-center gap-1.5 font-mono-tech text-[11px] text-[var(--ink-muted)] cursor-pointer">
                  <span>{params.grout.color.toUpperCase()}</span>
                  <input
                    type="color"
                    value={params.grout.color}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        grout: { ...p.grout, color: e.target.value },
                      }))
                    }
                    className="w-6 h-5 p-0 border border-[var(--border-grid)] bg-transparent cursor-pointer"
                  />
                </label>
              </div>
            )}

            {params.grout.mode === "blurred" && (
              <SliderRow
                label="Frosted background blur"
                value={params.grout.blurStrength}
                defaultValue={def.grout.blurStrength}
                min={0.1}
                max={1}
                step={0.05}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    grout: { ...p.grout, blurStrength: v },
                  }))
                }
              />
            )}
          </div>
        </div>
      )}

      {/* COLOR FILTERS & QUANTIZATION */}
      {showColor && (
        <div className="p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-medium text-[var(--ink-primary)]">Color mode</span>
            <label className="flex items-center gap-1.5 text-[11px] font-mono-tech text-[var(--ink-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={params.color.invert}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p,
                    color: { ...p.color, invert: e.target.checked },
                  }))
                }
                className="accent-[#e5ff00] cursor-pointer"
              />
              <span>INVERT</span>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-1">
            {COLOR_MODES.map((cm) => {
              const active = params.color.colorMode === cm.id;
              return (
                <button
                  key={cm.id}
                  type="button"
                  onClick={() =>
                    onChange((p) => ({
                      ...p,
                      color: { ...p.color, colorMode: cm.id },
                    }))
                  }
                  className={`py-1.5 px-2 border text-[11px] font-mono-tech transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                      : "bg-[var(--bg-elevated)] text-[var(--ink-primary)] border-[var(--border-grid)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {cm.label}
                </button>
              );
            })}
          </div>

          {params.color.colorMode === "duotone" && (
            <div className="p-2 border border-[var(--border-grid)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                <input
                  type="color"
                  value={params.color.duotoneShadow}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      color: { ...p.color, duotoneShadow: e.target.value },
                    }))
                  }
                  className="w-6 h-5 p-0 border border-[var(--border-grid)] bg-transparent cursor-pointer"
                />
                <span className="font-mono-tech text-[var(--ink-muted)]">Shadow</span>
              </label>
              <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                <span className="font-mono-tech text-[var(--ink-muted)]">Highlight</span>
                <input
                  type="color"
                  value={params.color.duotoneHighlight}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      color: { ...p.color, duotoneHighlight: e.target.value },
                    }))
                  }
                  className="w-6 h-5 p-0 border border-[var(--border-grid)] bg-transparent cursor-pointer"
                />
              </label>
            </div>
          )}

          <SliderRow
            label="Color levels (posterize)"
            value={params.color.colorLevels}
            defaultValue={def.color.colorLevels}
            min={2}
            max={32}
            step={1}
            formatValue={(v) => (v >= 32 ? "Continuous" : `${Math.round(v)} levels`)}
            onChange={(v) =>
              onChange((p) => ({ ...p, color: { ...p.color, colorLevels: v } }))
            }
          />

          <SliderRow
            label="Brightness"
            value={params.color.brightness}
            defaultValue={def.color.brightness}
            min={-0.45}
            max={0.45}
            step={0.01}
            formatValue={(v) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2))}
            onChange={(v) =>
              onChange((p) => ({ ...p, color: { ...p.color, brightness: v } }))
            }
          />

          <SliderRow
            label="Contrast"
            value={params.color.contrast}
            defaultValue={def.color.contrast}
            min={0.5}
            max={2}
            step={0.02}
            formatValue={(v) => `${v.toFixed(2)}x`}
            onChange={(v) =>
              onChange((p) => ({ ...p, color: { ...p.color, contrast: v } }))
            }
          />

          <SliderRow
            label="Saturation"
            value={params.color.saturation}
            defaultValue={def.color.saturation}
            min={0}
            max={2}
            step={0.02}
            formatValue={(v) => `${v.toFixed(2)}x`}
            onChange={(v) =>
              onChange((p) => ({ ...p, color: { ...p.color, saturation: v } }))
            }
          />

          <SliderRow
            label="Warmth"
            value={params.color.warmth}
            defaultValue={def.color.warmth}
            min={-0.5}
            max={0.5}
            step={0.02}
            formatValue={(v) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2))}
            onChange={(v) =>
              onChange((p) => ({ ...p, color: { ...p.color, warmth: v } }))
            }
          />

          <SliderRow
            label="Hue shift"
            value={params.color.hueShift}
            defaultValue={def.color.hueShift}
            min={-180}
            max={180}
            step={2}
            formatValue={(v) => `${Math.round(v)}°`}
            onChange={(v) =>
              onChange((p) => ({ ...p, color: { ...p.color, hueShift: v } }))
            }
          />
        </div>
      )}

      {/* POST FX, TOUCH RIPPLE & V2 LAYER SEAM */}
      {showFx && (
        <div className="p-3 space-y-2.5">
          <span className="block font-medium text-[var(--ink-primary)]">
            Atmosphere & touch interaction
          </span>

          <SliderRow
            label="Tile border glow"
            value={params.color.tileGlow}
            defaultValue={def.color.tileGlow}
            min={0}
            max={1}
            step={0.02}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) =>
              onChange((p) => ({ ...p, color: { ...p.color, tileGlow: v } }))
            }
          />

          <SliderRow
            label="Vignette"
            value={params.color.vignette}
            defaultValue={def.color.vignette}
            min={0}
            max={1}
            step={0.02}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) =>
              onChange((p) => ({ ...p, color: { ...p.color, vignette: v } }))
            }
          />

          <SliderRow
            label="Original / mosaic mix"
            value={params.color.mix}
            defaultValue={def.color.mix}
            min={0}
            max={1}
            step={0.02}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) =>
              onChange((p) => ({ ...p, color: { ...p.color, mix: v } }))
            }
          />

          <div className="pt-2 border-t border-[var(--border-grid)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[var(--ink-primary)]">Finger / mouse ripple</span>
              <div className="flex gap-1 font-mono-tech text-[10px]">
                {INTERACT_MODES.map((im) => (
                  <button
                    key={im.id}
                    type="button"
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        interaction: { ...p.interaction, mode: im.id },
                      }))
                    }
                    className={`px-2 py-0.5 border cursor-pointer ${
                      params.interaction.mode === im.id
                        ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                        : "border-[var(--border-grid)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {im.label}
                  </button>
                ))}
              </div>
            </div>

            {params.interaction.mode !== "off" && (
              <>
                <SliderRow
                  label="Ripple strength"
                  value={params.interaction.strength}
                  defaultValue={def.interaction.strength}
                  min={0.1}
                  max={1}
                  step={0.05}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) =>
                    onChange((p) => ({
                      ...p,
                      interaction: { ...p.interaction, strength: v },
                    }))
                  }
                />
                <SliderRow
                  label="Ripple radius"
                  value={params.interaction.radius}
                  defaultValue={def.interaction.radius}
                  min={0.08}
                  max={0.45}
                  step={0.02}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) =>
                    onChange((p) => ({
                      ...p,
                      interaction: { ...p.interaction, radius: v },
                    }))
                  }
                />
              </>
            )}
          </div>

          {/* V2 Dual-Image Layer Slot preview matching asc11.com Layer strip */}
          <div className="pt-2 border-t border-[var(--border-grid)]">
            <div className="flex items-center justify-between px-2.5 py-2 border border-dashed border-[var(--border-grid)] bg-[var(--bg-elevated)]/50 text-[var(--ink-muted)]">
              <div className="flex items-center gap-1.5 text-[11px]">
                <Layers className="w-3.5 h-3.5" />
                <span>Dual-Image Halftone Merge</span>
              </div>
              <span className="font-mono-tech text-[10px] px-1.5 py-0.5 border border-[var(--border-grid)]">
                V2 SLOT
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
