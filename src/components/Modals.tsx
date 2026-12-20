import React, { useState } from "react";
import { Camera, Download, FolderOpen, RotateCcw, Share2, X } from "lucide-react";
import { STUDIO_PRESETS } from "../data/presets";
import { getSampleThumbnailUrl, SAMPLE_ASSETS } from "../data/sampleAssets";
import { DEFAULT_STUDIO_PARAMS, type StudioParams } from "../engine/types";
import { canShareFiles } from "../utils/exportImage";

interface LibraryModalProps {
  open: boolean;
  target: "primary" | "secondary";
  onTargetChange: (target: "primary" | "secondary") => void;
  activePrimarySampleId?: string;
  activeSecondarySampleId?: string;
  onClose: () => void;
  onSelectSample: (id: string, target: "primary" | "secondary") => void;
  onUploadClick: (target: "primary" | "secondary") => void;
  onCameraSnapClick: (target: "primary" | "secondary") => void;
}

export const LibraryModal: React.FC<LibraryModalProps> = ({
  open,
  target,
  onTargetChange,
  activePrimarySampleId,
  activeSecondarySampleId,
  onClose,
  onSelectSample,
  onUploadClick,
  onCameraSnapClick,
}) => {
  if (!open) return null;

  const activeSampleId =
    target === "primary" ? activePrimarySampleId : activeSecondarySampleId;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Starter image library"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[85dvh] flex flex-col bg-[var(--bg-panel)] border border-[var(--border-grid)] shadow-2xl"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-grid)]">
          <div>
            <h2 className="text-sm font-semibold">Image Source & Starter Library</h2>
            <p className="text-[11px] text-[var(--ink-muted)]">
              Processed 100% in your browser — photos never leave your device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close library"
            className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Target Image A vs Image B (Dual-Image Merge) */}
        <div className="px-3 pt-2.5 grid grid-cols-2 gap-1 font-mono-tech text-[11px]">
          <button
            type="button"
            onClick={() => onTargetChange("primary")}
            className={`py-1.5 border cursor-pointer ${
              target === "primary"
                ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                : "border-[var(--border-grid)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]"
            }`}
          >
            LOAD INTO IMAGE A
          </button>
          <button
            type="button"
            onClick={() => onTargetChange("secondary")}
            className={`py-1.5 border cursor-pointer ${
              target === "secondary"
                ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                : "border-[var(--border-grid)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]"
            }`}
          >
            LOAD INTO IMAGE B (BLEND)
          </button>
        </div>

        <div className="p-3 grid grid-cols-2 gap-2 border-b border-[var(--border-grid)]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onUploadClick(target);
            }}
            className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[var(--accent-volt)] text-[var(--accent-ink)] font-mono-tech text-xs font-semibold cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
            <span>CHOOSE PHOTO ({target === "primary" ? "A" : "B"})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onCameraSnapClick(target);
            }}
            className="flex items-center justify-center gap-2 py-2.5 px-3 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] font-mono-tech text-xs cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>SNAP CAMERA ({target === "primary" ? "A" : "B"})</span>
          </button>
        </div>

        <div className="p-3 overflow-y-auto studio-scroll grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {SAMPLE_ASSETS.map((asset) => {
            const selected = activeSampleId === asset.id;
            return (
              <button
                key={asset.id}
                type="button"
                onClick={() => {
                  onSelectSample(asset.id, target);
                  onClose();
                }}
                className={`group text-left border transition-colors cursor-pointer overflow-hidden ${
                  selected
                    ? "border-[var(--accent-volt)] ring-1 ring-[var(--accent-volt)]"
                    : "border-[var(--border-grid)] hover:border-[var(--ink-muted)]"
                }`}
              >
                <div className="aspect-[4/5] w-full bg-[var(--bg-void)] overflow-hidden">
                  <img
                    src={getSampleThumbnailUrl(asset.id)}
                    alt={asset.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                </div>
                <div className="px-2 py-1.5 bg-[var(--bg-elevated)]">
                  <div className="text-[11px] font-medium truncate">{asset.name}</div>
                  <div className="text-[10px] font-mono-tech text-[var(--ink-muted)]">
                    {asset.tag}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PresetsModalProps {
  open: boolean;
  params: StudioParams;
  onClose: () => void;
  onApplyPreset: (next: StudioParams) => void;
}

export const PresetsModal: React.FC<PresetsModalProps> = ({
  open,
  params,
  onClose,
  onApplyPreset,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mosaic presets"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[80dvh] flex flex-col bg-[var(--bg-panel)] border border-[var(--border-grid)] shadow-2xl"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-grid)]">
          <h2 className="text-sm font-semibold">Curated Presets</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onApplyPreset({
                  ...structuredClone(DEFAULT_STUDIO_PARAMS),
                  aspectRatio: params.aspectRatio,
                });
                onClose();
              }}
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-mono-tech border border-[var(--border-grid)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>RESET</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close presets"
              className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-3 overflow-y-auto studio-scroll grid grid-cols-1 sm:grid-cols-2 gap-2">
          {STUDIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onApplyPreset(preset.apply(params.aspectRatio, params.blend));
                onClose();
              }}
              className="p-2.5 text-left border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:border-[var(--accent-volt)] transition-colors cursor-pointer"
            >
              <div className="text-xs font-semibold text-[var(--ink-primary)]">{preset.name}</div>
              <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">{preset.subtitle}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface ExportModalProps {
  open: boolean;
  isExporting: boolean;
  transparentActive: boolean;
  statusMessage: string | null;
  onClose: () => void;
  onExport: (
    format: "image/png" | "image/jpeg",
    maxEdge: number,
    preferShare: boolean,
  ) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  isExporting,
  transparentActive,
  statusMessage,
  onClose,
  onExport,
}) => {
  const [format, setFormat] = useState<"image/png" | "image/jpeg">("image/png");
  const [maxEdge, setMaxEdge] = useState<number>(3840);

  if (!open) return null;

  const shareSupported = canShareFiles();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export mosaic image"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm bg-[var(--bg-panel)] border border-[var(--border-grid)] shadow-2xl p-4 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Export Mosaic</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export"
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <div className="text-[var(--ink-muted)]">File format</div>
          <div className="grid grid-cols-2 gap-1.5 font-mono-tech">
            <button
              type="button"
              onClick={() => setFormat("image/png")}
              className={`py-2 px-2 border cursor-pointer ${
                format === "image/png"
                  ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                  : "border-[var(--border-grid)] bg-[var(--bg-elevated)]"
              }`}
            >
              PNG {transparentActive ? "(Alpha)" : "(Lossless)"}
            </button>
            <button
              type="button"
              onClick={() => setFormat("image/jpeg")}
              className={`py-2 px-2 border cursor-pointer ${
                format === "image/jpeg"
                  ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                  : "border-[var(--border-grid)] bg-[var(--bg-elevated)]"
              }`}
            >
              JPEG (Compact)
            </button>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <div className="text-[var(--ink-muted)]">Resolution cap</div>
          <div className="grid grid-cols-2 gap-1.5 font-mono-tech">
            <button
              type="button"
              onClick={() => setMaxEdge(3840)}
              className={`py-2 px-2 border cursor-pointer ${
                maxEdge === 3840
                  ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                  : "border-[var(--border-grid)] bg-[var(--bg-elevated)]"
              }`}
            >
              4K Max (3840px)
            </button>
            <button
              type="button"
              onClick={() => setMaxEdge(1920)}
              className={`py-2 px-2 border cursor-pointer ${
                maxEdge === 1920
                  ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                  : "border-[var(--border-grid)] bg-[var(--bg-elevated)]"
              }`}
            >
              HD Social (1920px)
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          {shareSupported && (
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onExport(format, maxEdge, true)}
              className="w-full py-2.5 px-4 flex items-center justify-center gap-2 bg-[var(--accent-volt)] text-[var(--accent-ink)] font-mono-tech text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-4 h-4" />
              <span>{isExporting ? "RENDERING..." : "SHARE / SAVE TO PHOTOS"}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isExporting}
            onClick={() => onExport(format, maxEdge, false)}
            className={`w-full py-2.5 px-4 flex items-center justify-center gap-2 font-mono-tech text-xs cursor-pointer disabled:opacity-50 ${
              shareSupported
                ? "border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--ink-primary)]"
                : "bg-[var(--accent-volt)] text-[var(--accent-ink)] font-semibold"
            }`}
          >
            <Download className="w-4 h-4" />
            <span>{isExporting ? "RENDERING..." : "DOWNLOAD IMAGE"}</span>
          </button>
        </div>

        {statusMessage && (
          <p className="text-[11px] font-mono-tech text-[var(--ink-muted)] text-center">
            {statusMessage}
          </p>
        )}
      </div>
    </div>
  );
};
