export interface ExportResult {
  method: "shared" | "downloaded" | "cancelled";
  filename: string;
}

export function canShareFiles(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.canShare !== "function") {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([0])], "probe.png", { type: "image/png" });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function saveOrShareBlob(
  blob: Blob,
  format: "image/png" | "image/jpeg",
  preferShareSheet: boolean,
): Promise<ExportResult> {
  const ext = format === "image/png" ? "png" : "jpg";
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const filename = `mosaic-it-${stamp}.${ext}`;

  if (preferShareSheet && typeof navigator !== "undefined" && typeof navigator.share === "function") {
    const file = new File([blob], filename, { type: format });
    if (typeof navigator.canShare !== "function" || navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: "MOSAIC-IT",
        });
        return { method: "shared", filename };
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return { method: "cancelled", filename };
        }
        // Fall through to standard file download if share failed for another reason
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);

  return { method: "downloaded", filename };
}
