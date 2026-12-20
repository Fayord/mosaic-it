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

  const [cameraFacing, setCameraFacing] = useState<CameraFacing>("environment");
  const [cameraQuality, setCameraQuality] = useState<CameraQuality>(720);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const bitmapRef = useRef<ImageBitmap | null>(null);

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

  const releaseBitmap = useCallback(() => {
    if (bitmapRef.current) {
      bitmapRef.current.close();
      bitmapRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCameraTracks();
      releaseBitmap();
    };
  }, [stopCameraTracks, releaseBitmap]);

  const selectSample = useCallback(
    (sampleId: string) => {
      stopCameraTracks();
      releaseBitmap();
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
    [stopCameraTracks, releaseBitmap],
  );

  const loadImageFile = useCallback(
    async (file: File) => {
      stopCameraTracks();
      setCameraError(null);

      try {
        let decoded: ImageBitmap | HTMLImageElement;
        let width = 0;
        let height = 0;

        if ("createImageBitmap" in window) {
          try {
            const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
            releaseBitmap();
            bitmapRef.current = bmp;
            decoded = bmp;
            width = bmp.width;
            height = bmp.height;
          } catch {
            const bmp = await createImageBitmap(file);
            releaseBitmap();
            bitmapRef.current = bmp;
            decoded = bmp;
            width = bmp.width;
            height = bmp.height;
          }
        } else {
          const url = URL.createObjectURL(file);
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error("Could not decode selected image."));
            el.src = url;
          });
          URL.revokeObjectURL(url);
          decoded = img;
          width = img.naturalWidth;
          height = img.naturalHeight;
        }

        setSource({
          kind: "upload",
          label: file.name || "Uploaded photo",
          element: decoded,
          width,
          height,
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
    [stopCameraTracks, releaseBitmap],
  );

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
      releaseBitmap();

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
    [cameraFacing, cameraQuality, stopCameraTracks, releaseBitmap],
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
    cameraFacing,
    cameraQuality,
    cameraError,
    isStartingCamera,
    clearError: () => setCameraError(null),
    selectSample,
    loadImageFile,
    startLiveCamera,
    flipLiveCamera,
    changeCameraQuality,
    freezeLiveFrame,
    stopLiveCameraToSample,
  };
}
