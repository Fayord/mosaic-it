import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Download,
  FolderOpen,
  Images,
  Layers,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Shuffle,
  Sliders,
  Sparkles,
  Sun,
} from "lucide-react";
import { CanvasStage } from "./components/CanvasStage";
import { ControlPanels, type MobileTabId } from "./components/ControlPanels";
import { ExportModal, LibraryModal, PresetsModal } from "./components/Modals";
import { generateRandomStudioParams } from "./data/presets";
import { MosaicRenderer } from "./engine/MosaicRenderer";
import {
  DEFAULT_STUDIO_PARAMS,
  type InteractionMode,
  type StudioParams,
  type TelemetryStats,
} from "./engine/types";
import { useImageSource } from "./hooks/useImageSource";
import { saveOrShareBlob } from "./utils/exportImage";

const MOBILE_TABS: Array<{ id: MobileTabId; label: string }> = [
  { id: "style", label: "STYLE" },
  { id: "connect", label: "CONNECT" },
  { id: "blend", label: "BLEND" },
  { id: "color", label: "COLOR" },
  { id: "fx", label: "FX" },
];

export const App: React.FC = () => {
  const [params, setParams] = useState<StudioParams>(() =>
    structuredClone(DEFAULT_STUDIO_PARAMS),
  );
  const [mobileTab, setMobileTab] = useState<MobileTabId>("style");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryTarget, setLibraryTarget] = useState<"primary" | "secondary">("primary");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryStats>({
    fps: 60,
    tilesEstimate: 2200,
    outputWidth: 1080,
    outputHeight: 1350,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<MosaicRenderer | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const snapInputRef = useRef<HTMLInputElement | null>(null);
  const pendingFileTargetRef = useRef<"primary" | "secondary">("primary");

  const {
    source,
    secondarySource,
    cameraQuality,
    cameraError,
    isStartingCamera,
    clearError,
    selectSample,
    selectSecondarySample,
    loadImageFile,
    loadSecondaryImageFile,
    swapPrimaryAndSecondary,
    startLiveCamera,
    flipLiveCamera,
    changeCameraQuality,
    freezeLiveFrame,
    stopLiveCameraToSample,
  } = useImageSource();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "light") {
      root.classList.remove("dark");
      root.classList.add("light");
    } else {
      root.classList.remove("light");
      root.classList.add("dark");
    }
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const renderer = new MosaicRenderer(canvas, params, (stats) => {
        setTelemetry(stats);
      });
      rendererRef.current = renderer;
      return () => {
        renderer.destroy();
        rendererRef.current = null;
      };
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : "WebGL2 could not start on this browser.",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    rendererRef.current?.setSource(source.element, source.width, source.height, {
      isLiveVideo: source.isLiveVideo,
      mirrorX: source.mirrorX,
    });
  }, [source]);

  useEffect(() => {
    rendererRef.current?.setSecondarySource(
      secondarySource.element,
      secondarySource.width,
      secondarySource.height,
    );
  }, [secondarySource]);

  useEffect(() => {
    rendererRef.current?.setParams(params);
  }, [params]);

  useEffect(() => {
    const isTypingTarget = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT");

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLibraryOpen(false);
        setPresetsOpen(false);
        setExportOpen(false);
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        rendererRef.current?.setCompareRaw(true);
      } else if ((e.key === "r" || e.key === "R") && !e.metaKey && !e.ctrlKey) {
        setParams((prev) =>
          generateRandomStudioParams(prev.aspectRatio, prev.interaction, prev.blend),
        );
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        rendererRef.current?.setCompareRaw(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const handleRandomize = useCallback(() => {
    setParams((prev) =>
      generateRandomStudioParams(prev.aspectRatio, prev.interaction, prev.blend),
    );
  }, []);

  const handleToggleInteraction = useCallback(() => {
    const order: InteractionMode[] = ["off", "push", "attract"];
    setParams((prev) => {
      const next = order[(order.indexOf(prev.interaction.mode) + 1) % order.length];
      return {
        ...prev,
        interaction: { ...prev.interaction, mode: next },
      };
    });
  }, []);

  const handleToggleLiveCam = useCallback(() => {
    if (source.kind === "camera-live") {
      stopLiveCameraToSample();
    } else {
      void startLiveCamera();
    }
  }, [source.kind, startLiveCamera, stopLiveCameraToSample]);

  const handleOpenLibrary = useCallback((target: "primary" | "secondary") => {
    setLibraryTarget(target);
    setLibraryOpen(true);
  }, []);

  const handleTriggerUpload = useCallback((target: "primary" | "secondary") => {
    pendingFileTargetRef.current = target;
    uploadInputRef.current?.click();
  }, []);

  const handleTriggerCameraSnap = useCallback((target: "primary" | "secondary") => {
    pendingFileTargetRef.current = target;
    snapInputRef.current?.click();
  }, []);

  const handleSelectSample = useCallback(
    (sampleId: string, target: "primary" | "secondary") => {
      if (target === "secondary") {
        selectSecondarySample(sampleId);
        setParams((p) => ({ ...p, blend: { ...p.blend, enabled: true } }));
      } else {
        selectSample(sampleId);
      }
    },
    [selectSample, selectSecondarySample],
  );

  const handleExport = useCallback(
    async (format: "image/png" | "image/jpeg", maxEdge: number, preferShare: boolean) => {
      if (!rendererRef.current) return;
      setIsExporting(true);
      setExportStatus(null);
      try {
        const { blob, width, height } = await rendererRef.current.exportHighResBlob(
          format,
          maxEdge,
        );
        const result = await saveOrShareBlob(blob, format, preferShare);
        if (result.method === "shared") {
          setExportStatus(`Shared ${width}×${height} mosaic.`);
        } else if (result.method === "downloaded") {
          setExportStatus(`Saved ${result.filename} (${width}×${height}).`);
        }
      } catch (err) {
        setExportStatus(
          err instanceof Error ? err.message : "Export failed. Try HD 1920px resolution.",
        );
      } finally {
        setIsExporting(false);
      }
    },
    [],
  );

  const onFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (pendingFileTargetRef.current === "secondary") {
        setParams((p) => ({ ...p, blend: { ...p.blend, enabled: true } }));
        void loadSecondaryImageFile(file);
      } else {
        void loadImageFile(file);
      }
    }
    e.target.value = "";
  };

  const stageLabel = params.blend.enabled
    ? `${source.label} + ${secondarySource.label}`
    : source.label;

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[var(--bg-void)] text-[var(--ink-primary)] overflow-hidden">
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        onChange={onFilePicked}
        className="hidden"
      />
      <input
        ref={snapInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onFilePicked}
        className="hidden"
      />

      {/* TOP NAVIGATION BAR */}
      <header className="h-11 shrink-0 px-3 border-b border-[var(--border-grid)] bg-[var(--bg-panel)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-bold tracking-tight text-sm flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 bg-[var(--accent-volt)]" />
            <span>MOSAIC-IT</span>
          </span>

          <div className="hidden sm:flex items-center gap-1 font-mono-tech text-[11px]">
            <button
              type="button"
              onClick={() => handleOpenLibrary("primary")}
              className="px-2 py-1 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] flex items-center gap-1 cursor-pointer"
            >
              <Images className="w-3.5 h-3.5" />
              <span>LIBRARY</span>
            </button>
            <button
              type="button"
              onClick={() => setPresetsOpen(true)}
              className="px-2 py-1 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>TEMPLATES</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setParams((p) => ({
                  ...p,
                  blend: { ...p.blend, enabled: !p.blend.enabled },
                }))
              }
              className={`px-2 py-1 border flex items-center gap-1 cursor-pointer ${
                params.blend.enabled
                  ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] border-[var(--accent-volt)] font-semibold"
                  : "border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>2-IMAGE MERGE</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 font-mono-tech text-[11px]">
          <button
            type="button"
            onClick={() => handleOpenLibrary("primary")}
            className="sm:hidden px-2 py-1 border border-[var(--border-grid)] bg-[var(--bg-elevated)] flex items-center gap-1 cursor-pointer"
          >
            <Images className="w-3.5 h-3.5" />
            <span>LIBRARY</span>
          </button>
          <button
            type="button"
            onClick={() => handleTriggerUpload("primary")}
            aria-label="Add image from storage"
            className="px-2 py-1 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] flex items-center gap-1 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">ADD IMAGE</span>
          </button>
          <button
            type="button"
            onClick={() => handleTriggerCameraSnap("primary")}
            aria-label="Snap photo with camera"
            className="lg:hidden px-2 py-1 border border-[var(--border-grid)] bg-[var(--bg-elevated)] flex items-center gap-1 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="p-1.5 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen((o) => !o)}
            aria-label={sidebarOpen ? "Hide right sidebar" : "Show right sidebar"}
            className="hidden lg:flex p-1.5 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            {sidebarOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </header>

      {(cameraError || webglError) && (
        <div className="shrink-0 px-3 py-1.5 bg-[#2a0c14] border-b border-[#ff3b5c] text-[#ffd6de] text-xs flex items-center justify-between gap-2">
          <span>{webglError ?? cameraError}</span>
          {cameraError && (
            <button
              type="button"
              onClick={clearError}
              className="font-mono-tech text-[11px] underline cursor-pointer"
            >
              DISMISS
            </button>
          )}
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <CanvasStage
          canvasRef={canvasRef}
          params={params}
          telemetry={telemetry}
          sourceKind={source.kind}
          sourceLabel={stageLabel}
          onAspectChange={(aspectRatio) =>
            setParams((p) => ({ ...p, aspectRatio }))
          }
          onGroutColorChange={(color) =>
            setParams((p) => ({ ...p, grout: { ...p.grout, color } }))
          }
          onToggleInteraction={handleToggleInteraction}
          onCompareChange={(comparing) => rendererRef.current?.setCompareRaw(comparing)}
          onPointerCanvas={(uvX, uvY, active) =>
            rendererRef.current?.setPointer(uvX, uvY, active)
          }
          onDropFile={(file) => void loadImageFile(file)}
          onFlipCamera={() => void flipLiveCamera()}
          onFreezeCamera={freezeLiveFrame}
        />

        {/* MOBILE-FIRST BOTTOM TABBED INSTRUMENT DECK (< 1024px) */}
        <aside className="lg:hidden h-[43dvh] shrink-0 flex flex-col bg-[var(--bg-panel)]">
          <div
            role="tablist"
            aria-label="Mobile editor panels"
            className="grid grid-cols-5 border-b border-[var(--border-grid)] font-mono-tech text-[10px]"
          >
            {MOBILE_TABS.map((tab) => {
              const active = mobileTab === tab.id;
              const showBadge = tab.id === "blend" && params.blend.enabled;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setMobileTab(tab.id)}
                  className={`py-2 px-1 text-center border-r last:border-r-0 border-[var(--border-grid)] transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                    active
                      ? "bg-[var(--accent-volt)] text-[var(--accent-ink)] font-semibold"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  {showBadge && (
                    <span
                      className={`inline-block w-1.5 h-1.5 ${
                        active ? "bg-[var(--accent-ink)]" : "bg-[var(--accent-volt)]"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll">
            <ControlPanels
              params={params}
              onChange={setParams}
              sourceKind={source.kind}
              primaryLabel={source.label}
              secondaryLabel={secondarySource.label}
              cameraQuality={cameraQuality}
              isStartingCamera={isStartingCamera}
              onOpenLibrary={handleOpenLibrary}
              onTriggerUpload={handleTriggerUpload}
              onTriggerCameraSnap={handleTriggerCameraSnap}
              onSwapSources={swapPrimaryAndSecondary}
              onToggleLiveCam={handleToggleLiveCam}
              onChangeCameraQuality={(q) => void changeCameraQuality(q)}
              mobileTab={mobileTab}
            />
          </div>

          <div className="shrink-0 grid grid-cols-3 gap-1.5 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] border-t border-[var(--border-grid)] bg-[var(--bg-panel)] font-mono-tech text-xs">
            <button
              type="button"
              onClick={() => setPresetsOpen(true)}
              className="py-2 px-2 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>PRESETS</span>
            </button>
            <button
              type="button"
              onClick={handleRandomize}
              className="py-2 px-2 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>RANDOM</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExportStatus(null);
                setExportOpen(true);
              }}
              className="py-2 px-2 bg-[var(--accent-volt)] text-[var(--accent-ink)] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>EXPORT</span>
            </button>
          </div>
        </aside>

        {/* DESKTOP RIGHT CONTROL SIDEBAR (>= 1024px) */}
        {sidebarOpen && (
          <aside className="hidden lg:flex lg:w-[376px] shrink-0 flex-col bg-[var(--bg-panel)] h-full">
            <div className="flex-1 min-h-0 overflow-y-auto studio-scroll">
              <ControlPanels
                params={params}
                onChange={setParams}
                sourceKind={source.kind}
                primaryLabel={source.label}
                secondaryLabel={secondarySource.label}
                cameraQuality={cameraQuality}
                isStartingCamera={isStartingCamera}
                onOpenLibrary={handleOpenLibrary}
                onTriggerUpload={handleTriggerUpload}
                onTriggerCameraSnap={handleTriggerCameraSnap}
                onSwapSources={swapPrimaryAndSecondary}
                onToggleLiveCam={handleToggleLiveCam}
                onChangeCameraQuality={(q) => void changeCameraQuality(q)}
              />
            </div>

            <div className="shrink-0 grid grid-cols-3 gap-2 p-3 border-t border-[var(--border-grid)] bg-[var(--bg-panel)] font-mono-tech text-xs">
              <button
                type="button"
                onClick={() => setPresetsOpen(true)}
                className="py-2.5 px-2 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>PRESETS</span>
              </button>
              <button
                type="button"
                onClick={handleRandomize}
                className="py-2.5 px-2 border border-[var(--border-grid)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>RANDOM</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportStatus(null);
                  setExportOpen(true);
                }}
                className="py-2.5 px-2 bg-[var(--accent-volt)] text-[var(--accent-ink)] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>EXPORT</span>
              </button>
            </div>
          </aside>
        )}
      </main>

      <LibraryModal
        open={libraryOpen}
        target={libraryTarget}
        onTargetChange={setLibraryTarget}
        activePrimarySampleId={source.sampleId}
        activeSecondarySampleId={secondarySource.sampleId}
        onClose={() => setLibraryOpen(false)}
        onSelectSample={handleSelectSample}
        onUploadClick={handleTriggerUpload}
        onCameraSnapClick={handleTriggerCameraSnap}
      />

      <PresetsModal
        open={presetsOpen}
        params={params}
        onClose={() => setPresetsOpen(false)}
        onApplyPreset={(next) => setParams(next)}
      />

      <ExportModal
        open={exportOpen}
        isExporting={isExporting}
        transparentActive={params.grout.mode === "transparent"}
        statusMessage={exportStatus}
        onClose={() => setExportOpen(false)}
        onExport={(fmt, edge, share) => void handleExport(fmt, edge, share)}
      />
    </div>
  );
};
export default App;
