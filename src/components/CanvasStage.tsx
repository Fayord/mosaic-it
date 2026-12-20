import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Eye, Hand, RefreshCw, RotateCcw, Upload, ZoomOut } from "lucide-react";
import type {
  AspectRatioId,
  InteractionMode,
  StudioParams,
  TelemetryStats,
} from "../engine/types";
import type { ActiveSourceKind } from "../hooks/useImageSource";

const ASPECT_OPTIONS: Array<{ id: AspectRatioId; label: string }> = [
  { id: "original", label: "ORIG" },
  { id: "16:9", label: "16:9" },
  { id: "4:3", label: "4:3" },
  { id: "1:1", label: "1:1" },
  { id: "3:4", label: "3:4" },
  { id: "9:16", label: "9:16" },
];

interface CanvasStageProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  params: StudioParams;
  telemetry: TelemetryStats;
  sourceKind: ActiveSourceKind;
  sourceLabel: string;
  onAspectChange: (ar: AspectRatioId) => void;
  onGroutColorChange: (hex: string) => void;
  onToggleInteraction: () => void;
  onCompareChange: (comparing: boolean) => void;
  onPointerCanvas: (uvX: number, uvY: number, active: boolean) => void;
  onDropFile: (file: File) => void;
  onFlipCamera: () => void;
  onFreezeCamera: () => void;
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  canvasRef,
  params,
  telemetry,
  sourceKind,
  sourceLabel,
  onAspectChange,
  onGroutColorChange,
  onToggleInteraction,
  onCompareChange,
  onPointerCanvas,
  onDropFile,
  onFlipCamera,
  onFreezeCamera,
}) => {
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isComparing, setIsComparing] = useState(false);
  const [comparePinned, setComparePinned] = useState(false);
  const [warpPinnedUv, setWarpPinnedUv] = useState<{ x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const lastSingleRef = useRef<{ x: number; y: number } | null>(null);
  const compareDownAtRef = useRef<number | null>(null);

  // Clear pinned warp whenever Touch Warp is turned off
  useEffect(() => {
    if (params.interaction.mode === "off") {
      setWarpPinnedUv(null);
      onPointerCanvas(0.5, 0.5, false);
    }
  }, [params.interaction.mode, onPointerCanvas]);

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const resetWarpPoint = useCallback(() => {
    setWarpPinnedUv(null);
    onPointerCanvas(0.5, 0.5, false);
  }, [onPointerCanvas]);

  const updateCanvasUvFromEvent = useCallback(
    (clientX: number, clientY: number, active: boolean, pinState = false) => {
      const el = canvasRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const uvX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const uvY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      onPointerCanvas(uvX, uvY, active);
      if (pinState && active) {
        setWarpPinnedUv({ x: uvX, y: uvY });
      }
    },
    [canvasRef, onPointerCanvas],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, input, label, a")) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchStartDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoomRef.current = zoom;
    } else if (pointersRef.current.size === 1) {
      lastSingleRef.current = { x: e.clientX, y: e.clientY };
      if (params.interaction.mode !== "off") {
        updateCanvasUvFromEvent(e.clientX, e.clientY, true, true);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointersRef.current.size === 2 && pinchStartDistRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextZoom = Math.max(
        1,
        Math.min(4, pinchStartZoomRef.current * (dist / pinchStartDistRef.current)),
      );
      setZoom(nextZoom);
      if (nextZoom <= 1.01) setPan({ x: 0, y: 0 });
      return;
    }

    if (params.interaction.mode !== "off") {
      const isDown = pointersRef.current.size === 1;
      if (isDown) {
        updateCanvasUvFromEvent(e.clientX, e.clientY, true, true);
        return;
      }
      if (e.pointerType === "mouse" && !warpPinnedUv) {
        updateCanvasUvFromEvent(e.clientX, e.clientY, true, false);
      }
    }

    if (pointersRef.current.size === 1 && zoom > 1.01 && lastSingleRef.current) {
      const dx = e.clientX - lastSingleRef.current.x;
      const dy = e.clientY - lastSingleRef.current.y;
      lastSingleRef.current = { x: e.clientX, y: e.clientY };
      setPan((prev) => ({
        x: Math.max(-280, Math.min(280, prev.x + dx)),
        y: Math.max(-280, Math.min(280, prev.y + dy)),
      }));
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      lastSingleRef.current = null;
      // Keep touch/click warp pinned at the touched point so mobile users see & can export it
    }
  };

  const handlePointerLeaveStage = () => {
    if (params.interaction.mode !== "off" && !warpPinnedUv) {
      onPointerCanvas(0.5, 0.5, false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    setZoom((prev) => {
      const next = Math.max(1, Math.min(4, prev - e.deltaY * 0.003));
      if (next <= 1.02) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  // Supports BOTH tap-to-toggle AND press-and-hold (>240ms) to compare original vs mosaic
  const handleComparePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    compareDownAtRef.current = performance.now();
    if (!comparePinned) {
      setIsComparing(true);
      onCompareChange(true);
    }
  };

  const handleComparePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const downAt = compareDownAtRef.current;
    compareDownAtRef.current = null;
    const heldMs = downAt !== null ? performance.now() - downAt : 0;

    if (heldMs < 240) {
      // Quick tap -> toggle pinned compare state
      const nextPinned = !comparePinned;
      setComparePinned(nextPinned);
      setIsComparing(nextPinned);
      onCompareChange(nextPinned);
    } else {
      // Press-and-hold release -> return to mosaic
      setComparePinned(false);
      setIsComparing(false);
      onCompareChange(false);
    }
  };

  const handleComparePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    compareDownAtRef.current = null;
    if (!comparePinned) {
      setIsComparing(false);
      onCompareChange(false);
    }
  };

  const interactLabel: Record<InteractionMode, string> = {
    off: "Touch Warp: Off",
    push: "Touch Warp: Push",
    attract: "Touch Warp: Pull",
  };

  return (
    <section className="flex flex-col flex-1 min-h-0 bg-[var(--bg-void)] border-b lg:border-b-0 lg:border-r border-[var(--border-grid)]">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const file = e.dataTransfer.files?.[0];
          if (file && file.type.startsWith("image/")) {
            onDropFile(file);
          }
        }}
        className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden select-none"
      >
        {/* Dedicated Gesture Surface (kept separate from floating buttons) */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onPointerLeave={handlePointerLeaveStage}
          onWheel={handleWheel}
          className="w-full h-full flex items-center justify-center p-2 sm:p-4 touch-none"
        >
          <div
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transformOrigin: "center center",
            }}
            className="relative flex items-center justify-center max-w-full max-h-full transition-transform duration-75"
          >
            <canvas
              ref={canvasRef}
              data-testid="mosaic-canvas"
              className={`max-w-full max-h-[42dvh] sm:max-h-[48dvh] lg:max-h-[calc(100dvh-118px)] w-auto h-auto object-contain border border-[var(--border-grid)] shadow-2xl ${
                params.interaction.mode !== "off" ? "cursor-crosshair" : ""
              }`}
            />
          </div>
        </div>

        {/* Top-left subtle source badge */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5 bg-[var(--bg-panel)]/90 border border-[var(--border-grid)] px-2 py-1 text-[11px] font-mono-tech text-[var(--ink-muted)]">
          <span
            className={`inline-block w-1.5 h-1.5 ${
              sourceKind === "camera-live" ? "bg-[#ff3b5c] animate-pulse" : "bg-[var(--accent-volt)]"
            }`}
          />
          <span className="truncate max-w-[140px] sm:max-w-[240px] uppercase">{sourceLabel}</span>
          {isComparing && (
            <span className="ml-1 px-1 bg-[var(--accent-volt)] text-[var(--accent-ink)] font-semibold">
              ORIGINAL
            </span>
          )}
        </div>

        {/* Top-right floating canvas utility pills (isolated from canvas pointer capture) */}
        <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
          {zoom > 1.02 && (
            <button
              type="button"
              onClick={resetZoom}
              className="flex items-center gap-1 bg-[var(--bg-panel)]/95 hover:bg-[var(--bg-hover)] border border-[var(--border-grid)] px-2 py-1 text-[11px] font-mono-tech text-[var(--ink-primary)] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
              <span>{zoom.toFixed(1)}x</span>
            </button>
          )}

          <button
            type="button"
            data-testid="touch-warp-button"
            onClick={onToggleInteraction}
            title="Touch Warp lets you push or pull mosaic tiles with your finger or mouse"
            className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-mono-tech cursor-pointer transition-colors ${
              params.interaction.mode !== "off"
                ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-medium"
                : "bg-[var(--bg-panel)]/95 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] border-[var(--border-grid)]"
            }`}
          >
            <Hand className="w-3 h-3" />
            <span className="hidden sm:inline">{interactLabel[params.interaction.mode]}</span>
            <span className="sm:hidden">
              {params.interaction.mode === "off"
                ? "WARP"
                : `WARP: ${params.interaction.mode === "push" ? "PUSH" : "PULL"}`}
            </span>
          </button>

          <button
            type="button"
            data-testid="compare-button"
            aria-pressed={isComparing}
            aria-label="Tap or hold to compare original image"
            onPointerDown={handleComparePointerDown}
            onPointerUp={handleComparePointerUp}
            onPointerCancel={handleComparePointerCancel}
            className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-mono-tech cursor-pointer select-none ${
              isComparing
                ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                : "bg-[var(--bg-panel)]/95 text-[var(--ink-primary)] border-[var(--border-grid)]"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isComparing ? "ORIGINAL" : "COMPARE"}</span>
          </button>
        </div>

        {/* Helpful guidance banner when Touch Warp is active */}
        {params.interaction.mode !== "off" && sourceKind !== "camera-live" && (
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-[var(--bg-panel)]/95 border border-[var(--border-grid)] px-2.5 py-1 text-[11px] font-mono-tech text-[var(--ink-primary)] whitespace-nowrap">
            <span>
              {warpPinnedUv
                ? `Tiles ${params.interaction.mode === "push" ? "pushed" : "pulled"} — drag image to move`
                : `Touch or drag image to ${params.interaction.mode === "push" ? "push" : "pull"} tiles`}
            </span>
            {warpPinnedUv && (
              <button
                type="button"
                onClick={resetWarpPoint}
                className="flex items-center gap-1 px-1.5 py-0.5 bg-[var(--bg-elevated)] border border-[var(--border-grid)] text-[10px] text-[var(--accent-volt)] cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>CENTER</span>
              </button>
            )}
          </div>
        )}

        {/* Live Camera floating controls */}
        {sourceKind === "camera-live" && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-[var(--bg-panel)]/95 border border-[var(--border-grid)] px-2.5 py-1.5 shadow-lg">
            <button
              type="button"
              onClick={onFlipCamera}
              className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-tech border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--ink-primary)] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>FLIP</span>
            </button>
            <button
              type="button"
              onClick={onFreezeCamera}
              className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-mono-tech font-semibold bg-[var(--accent-volt)] text-[var(--accent-ink)] cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>FREEZE FRAME</span>
            </button>
          </div>
        )}

        {/* Drag-and-drop overlay */}
        {isDraggingFile && (
          <div className="pointer-events-none absolute inset-2 z-30 border-2 border-dashed border-[var(--accent-volt)] bg-black/75 flex flex-col items-center justify-center gap-2 text-[#e5ff00]">
            <Upload className="w-7 h-7" />
            <span className="font-mono-tech text-xs uppercase">Drop image to mosaic</span>
          </div>
        )}
      </div>

      {/* Aspect Ratio + BG Bar + Telemetry Strip */}
      <div className="border-t border-[var(--border-grid)] bg-[var(--bg-panel)] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech">
        <div
          role="tablist"
          aria-label="Output aspect ratio"
          className="flex items-center gap-0.5 overflow-x-auto no-scrollbar"
        >
          {ASPECT_OPTIONS.map((opt) => {
            const selected = params.aspectRatio === opt.id;
            return (
              <button
                key={opt.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => onAspectChange(opt.id)}
                className={`px-2 py-0.5 border text-[10px] transition-colors cursor-pointer ${
                  selected
                    ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                    : "bg-transparent text-[var(--ink-muted)] border-transparent hover:border-[var(--border-grid)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-[10px] text-[var(--ink-muted)] ml-auto">
          {params.grout.mode === "solid" && (
            <label className="flex items-center gap-1 cursor-pointer" title="Solid gap background color">
              <span>BG</span>
              <input
                type="color"
                aria-label="Background color"
                value={params.grout.color}
                onChange={(e) => onGroutColorChange(e.target.value)}
                className="w-4 h-4 p-0 border border-[var(--border-grid)] bg-transparent cursor-pointer"
              />
            </label>
          )}
          <span className="hidden sm:inline">
            STYLE <strong className="text-[var(--ink-primary)] uppercase">{params.mosaic.shape}</strong>
          </span>
          <span>
            TILES <strong className="text-[var(--ink-primary)]">{telemetry.tilesEstimate}</strong>
          </span>
          <span>
            RES{" "}
            <strong className="text-[var(--ink-primary)]">
              {telemetry.outputWidth}×{telemetry.outputHeight}
            </strong>
          </span>
          <span className="hidden md:inline">
            FPS <strong className="text-[var(--ink-primary)]">{telemetry.fps}</strong>
          </span>
        </div>
      </div>
    </section>
  );
};
