import { useCallback, useEffect, useRef, useState } from "react";
import { renderSampleCanvas, SAMPLE_ASSETS } from "../data/sampleAssets";

export type ActiveSourceKind = "sample" | "upload" | "camera-live" | "camera-frozen";
export type CameraQuality = 360 | 720 | 1080;
export type CameraFacing = "environment" | "user";

export interface SourcePayload {
  kind: ActiveSourceKind;
  label: string;
  sampleId?: string;
  element: TexImageSource;
  width: number;
  height: number;
  isLiveVideo: boolean;
  mirrorX: boolean;
}

async function decodeFileToImage(
  file: File,
): Promise<{ element: ImageBitmap | HTMLImageElement; width: number; height: number }> {
  if ("createImageBitmap" in window) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { element: bmp, width: bmp.width, height: bmp.height };
    } catch {
      const bmp = await createImageBitmap(file);
      return { element: bmp, width: bmp.width, height: bmp.height };
    }
  }
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode selected image."));
    el.src = url;
  });
  URL.revokeObjectURL(url);
  return { element: img, width: img.naturalWidth, height: img.naturalHeight };
}

export function useImageSource() {
  const [source, setSource] = useState<SourcePayload>(() => {
    const initial = SAMPLE_ASSETS[0];
    const canvas = renderSampleCanvas(initial.id);
    return {
      kind: "sample",
      label: initial.name,
      sampleId: initial.id,
      element: canvas,
      width: canvas.width,
      height: canvas.height,
      isLiveVideo: false,
      mirrorX: false,
    };
  });

  // V2 Secondary Image Source (ready immediately with contrasting starter asset)
  const [secondarySource, setSecondarySource] = useState<SourcePayload>(() => {
    const second = SAMPLE_ASSETS[2]; // Bauhaus Geometry
    const canvas = renderSampleCanvas(second.id);
    return {
      kind: "sample",
      label: second.name,
      sampleId: second.id,
      element: canvas,
      width: canvas.width,
      height: canvas.height,
      isLiveVideo: false,
      mirrorX: false,
    };
  });

  const [cameraFacing, setCameraFacing] = useState<CameraFacing>("environment");
  const [cameraQuality, setCameraQuality] = useState<CameraQuality>(720);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const primaryBitmapRef = useRef<ImageBitmap | null>(null);
  const secondaryBitmapRef = useRef<ImageBitmap | null>(null);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
  }, []);

  const releasePrimaryBitmap = useCallback(() => {
    if (primaryBitmapRef.current) {
      primaryBitmapRef.current.close();
      primaryBitmapRef.current = null;
    }
  }, []);

  const releaseSecondaryBitmap = useCallback(() => {
    if (secondaryBitmapRef.current) {
      secondaryBitmapRef.current.close();
      secondaryBitmapRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCameraTracks();
      releasePrimaryBitmap();
      releaseSecondaryBitmap();
    };
  }, [stopCameraTracks, releasePrimaryBitmap, releaseSecondaryBitmap]);

  const selectSample = useCallback(
    (sampleId: string) => {
      stopCameraTracks();
      releasePrimaryBitmap();
      setCameraError(null);
      const asset = SAMPLE_ASSETS.find((a) => a.id === sampleId) ?? SAMPLE_ASSETS[0];
      const canvas = renderSampleCanvas(asset.id);
      setSource({
        kind: "sample",
        label: asset.name,
        sampleId: asset.id,
        element: canvas,
        width: canvas.width,
        height: canvas.height,
        isLiveVideo: false,
        mirrorX: false,
      });
    },
    [stopCameraTracks, releasePrimaryBitmap],
  );

  const selectSecondarySample = useCallback(
    (sampleId: string) => {
      releaseSecondaryBitmap();
      setCameraError(null);
      const asset = SAMPLE_ASSETS.find((a) => a.id === sampleId) ?? SAMPLE_ASSETS[1];
      const canvas = renderSampleCanvas(asset.id);
      setSecondarySource({
        kind: "sample",
        label: asset.name,
        sampleId: asset.id,
        element: canvas,
        width: canvas.width,
        height: canvas.height,
        isLiveVideo: false,
        mirrorX: false,
      });
    },
    [releaseSecondaryBitmap],
  );

  const loadImageFile = useCallback(
    async (file: File) => {
      stopCameraTracks();
      setCameraError(null);

      try {
        const decoded = await decodeFileToImage(file);
        releasePrimaryBitmap();
        if ("close" in decoded.element) {
          primaryBitmapRef.current = decoded.element;
        }

        setSource({
          kind: "upload",
          label: file.name || "Uploaded photo",
          element: decoded.element,
          width: decoded.width,
          height: decoded.height,
          isLiveVideo: false,
          mirrorX: false,
        });
      } catch (err) {
        setCameraError(
          err instanceof Error
            ? err.message
            : "Unsupported image format. Choose a PNG, JPG, or WebP image.",
        );
      }
    },
    [stopCameraTracks, releasePrimaryBitmap],
  );

  const loadSecondaryImageFile = useCallback(
    async (file: File) => {
      setCameraError(null);
      try {
        const decoded = await decodeFileToImage(file);
        releaseSecondaryBitmap();
        if ("close" in decoded.element) {
          secondaryBitmapRef.current = decoded.element;
        }

        setSecondarySource({
          kind: "upload",
          label: file.name || "Second photo",
          element: decoded.element,
          width: decoded.width,
          height: decoded.height,
          isLiveVideo: false,
          mirrorX: false,
        });
      } catch (err) {
        setCameraError(
          err instanceof Error
            ? err.message
            : "Unsupported second image format. Choose a PNG, JPG, or WebP image.",
        );
      }
    },
    [releaseSecondaryBitmap],
  );

  const swapPrimaryAndSecondary = useCallback(() => {
    if (source.isLiveVideo) return;
    const prevPrimaryBmp = primaryBitmapRef.current;
    primaryBitmapRef.current = secondaryBitmapRef.current;
    secondaryBitmapRef.current = prevPrimaryBmp;

    const prevPrimary = source;
    setSource(secondarySource);
    setSecondarySource(prevPrimary);
  }, [source, secondarySource]);

  const startLiveCamera = useCallback(
    async (facing: CameraFacing = cameraFacing, quality: CameraQuality = cameraQuality) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Live camera requires HTTPS and a browser with camera access. Use Snap Photo instead.",
        );
        return;
      }

      setIsStartingCamera(true);
      setCameraError(null);
      stopCameraTracks();
      releasePrimaryBitmap();

      try {
        const idealLong = quality === 1080 ? 1920 : quality === 720 ? 1280 : 640;
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facing },
            width: { ideal: idealLong },
            height: { ideal: quality },
          },
        });

        let video = videoRef.current;
        if (!video) {
          video = document.createElement("video");
          video.playsInline = true;
          video.muted = true;
          video.autoplay = true;
          videoRef.current = video;
        }
        video.srcObject = stream;
        await video.play();

        streamRef.current = stream;
        setCameraFacing(facing);
        setCameraQuality(quality);

        setSource({
          kind: "camera-live",
          label: facing === "user" ? "Front Live Cam" : "Rear Live Cam",
          element: video,
          width: video.videoWidth || idealLong,
          height: video.videoHeight || quality,
          isLiveVideo: true,
          mirrorX: facing === "user",
        });
      } catch {
        setCameraError(
          "Camera permission was blocked or no camera was found. Allow camera access in browser settings or use Snap Photo.",
        );
      } finally {
        setIsStartingCamera(false);
      }
    },
    [cameraFacing, cameraQuality, stopCameraTracks, releasePrimaryBitmap],
  );

  const flipLiveCamera = useCallback(async () => {
    const nextFacing: CameraFacing = cameraFacing === "environment" ? "user" : "environment";
    await startLiveCamera(nextFacing, cameraQuality);
  }, [cameraFacing, cameraQuality, startLiveCamera]);

  const changeCameraQuality = useCallback(
    async (nextQuality: CameraQuality) => {
      setCameraQuality(nextQuality);
      if (source.kind === "camera-live") {
        await startLiveCamera(cameraFacing, nextQuality);
      }
    },
    [cameraFacing, source.kind, startLiveCamera],
  );

  const freezeLiveFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return;

    const frameCanvas = document.createElement("canvas");
    frameCanvas.width = video.videoWidth;
    frameCanvas.height = video.videoHeight;
    const ctx = frameCanvas.getContext("2d");
    if (!ctx) return;

    if (cameraFacing === "user") {
      ctx.translate(frameCanvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, frameCanvas.width, frameCanvas.height);
    stopCameraTracks();

    setSource({
      kind: "camera-frozen",
      label: "Captured Frame",
      element: frameCanvas,
      width: frameCanvas.width,
      height: frameCanvas.height,
      isLiveVideo: false,
      mirrorX: false,
    });
  }, [cameraFacing, stopCameraTracks]);

  const stopLiveCameraToSample = useCallback(() => {
    selectSample(SAMPLE_ASSETS[0].id);
  }, [selectSample]);

  return {
    source,
    secondarySource,
    cameraFacing,
    cameraQuality,
    cameraError,
    isStartingCamera,
    clearError: () => setCameraError(null),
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
  };
}
