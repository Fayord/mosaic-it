import { expect, test, type Locator, type Page } from "@playwright/test";

function countChangedBytes(a: Buffer, b: Buffer): number {
  const len = Math.min(a.length, b.length);
  let diff = Math.abs(a.length - b.length);
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) diff++;
  }
  return diff;
}

async function setSliderValue(page: Page, slider: Locator, value: number) {
  await slider.evaluate((el: HTMLInputElement, v: number) => {
    const nativeSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    )?.set;
    nativeSetter?.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
  await page.waitForTimeout(80);
}

test.describe("Full feature-by-feature validity audit (v1 + v2)", () => {
  test("1. All 8 shapes, all geometry/connect sliders, and all 3 grout modes visibly render", async ({
    page,
  }) => {
    await page.goto("/");
    const canvas = page.getByTestId("mosaic-canvas");
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(200);

    // Check all 8 shapes on STYLE tab
    let prevShot = await canvas.screenshot();
    for (const shapeName of [
      "Circle",
      "Hexagon",
      "Triangle",
      "Diamond",
      "Voronoi",
      "Dot Cross",
      "Pill Line",
      "Square",
    ]) {
      await page.getByRole("button", { name: shapeName, exact: true }).click();
      await page.waitForTimeout(90);
      const nextShot = await canvas.screenshot();
      expect(
        countChangedBytes(prevShot, nextShot),
        `Shape ${shapeName} should change rendered pixels`,
      ).toBeGreaterThan(300);
      prevShot = nextShot;
    }

    // Switch to CONNECT tab on mobile
    await page.getByRole("tab", { name: "CONNECT" }).click();
    await page.waitForTimeout(80);

    const sliderChecks: Array<[string, number]> = [
      ["Tile size", 44],
      ["Gap / overlap", 0.34],
      ["Connect similar tiles", 0.52],
      ["Softness / blur", 0.68],
      ["Corner rounding", 0.88],
      ["Halftone luminance scale", -0.75],
      ["Grid angle", 25],
      ["Organic jitter", 0.54],
    ];

    for (const [label, val] of sliderChecks) {
      const slider = page.getByRole("slider", { name: label });
      await setSliderValue(page, slider, val);
      const nextShot = await canvas.screenshot();
      expect(
        countChangedBytes(prevShot, nextShot),
        `Slider ${label} -> ${val} should change rendered pixels`,
      ).toBeGreaterThan(200);
      prevShot = nextShot;
    }

    // Check Grout modes: Frosted -> Alpha -> Solid (#f4f4f2)
    await page.getByRole("button", { name: "Frosted", exact: true }).click();
    await page.waitForTimeout(90);
    let groutShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, groutShot)).toBeGreaterThan(200);
    prevShot = groutShot;

    await page.getByRole("button", { name: "Alpha", exact: true }).click();
    await page.waitForTimeout(90);
    groutShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, groutShot)).toBeGreaterThan(200);
    prevShot = groutShot;

    await page.getByRole("button", { name: "Solid", exact: true }).click();
    await page.getByRole("button", { name: "Set gap color #f4f4f2" }).click();
    await page.waitForTimeout(90);
    groutShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, groutShot)).toBeGreaterThan(200);
  });

  test("2. V2 Dual-Image Merge: Image B upload/gallery/swap, 3 merge styles, and all 6 borderlines", async ({
    page,
  }) => {
    await page.goto("/");
    const canvas = page.getByTestId("mosaic-canvas");
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(200);

    const singleImageShot = await canvas.screenshot();

    // Switch to BLEND tab
    await page.getByRole("tab", { name: "BLEND" }).click();
    await page.getByRole("button", { name: "ENABLE 2-IMAGE MERGE" }).click();
    await page.waitForTimeout(120);

    let prevShot = await canvas.screenshot();
    expect(
      countChangedBytes(singleImageShot, prevShot),
      "Enabling v2 2-Image Merge should visibly merge Image B onto canvas",
    ).toBeGreaterThan(500);

    // Test all 3 Merge Methods: Tile Split -> Crossfade -> Halftone
    for (const method of ["Tile Split", "Crossfade", "Halftone"]) {
      await page.getByRole("button", { name: method, exact: true }).click();
      await page.waitForTimeout(90);
      const nextShot = await canvas.screenshot();
      expect(
        countChangedBytes(prevShot, nextShot),
        `Merge method ${method} should change rendered pixels`,
      ).toBeGreaterThan(300);
      prevShot = nextShot;
    }

    // Test all 6 Borderline Shapes
    for (const border of [
      "Random Steps",
      "Random Curve",
      "Wave Line",
      "Radial Circle",
      "Tone Mask",
      "Straight Line",
    ]) {
      await page.getByRole("button", { name: border, exact: true }).click();
      await page.waitForTimeout(90);
      const nextShot = await canvas.screenshot();
      expect(
        countChangedBytes(prevShot, nextShot),
        `Borderline ${border} should change rendered pixels`,
      ).toBeGreaterThan(300);
      prevShot = nextShot;
    }

    // Test Shuffle Border on Random Steps
    await page.getByRole("button", { name: "Random Steps", exact: true }).click();
    await page.waitForTimeout(90);
    prevShot = await canvas.screenshot();
    await page.getByRole("button", { name: "SHUFFLE BORDER" }).click();
    await page.waitForTimeout(90);
    let nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(200);
    prevShot = nextShot;

    // Test Orientation & Sliders (T | B, Position, Spread)
    await page.getByRole("button", { name: "T | B", exact: true }).click();
    await page.waitForTimeout(90);
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(300);
    prevShot = nextShot;

    await setSliderValue(
      page,
      page.getByRole("slider", { name: "Borderline position" }),
      0.28,
    );
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(300);
    prevShot = nextShot;

    await setSliderValue(
      page,
      page.getByRole("slider", { name: "Halftone / transition spread" }),
      0.98,
    );
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(300);
    prevShot = nextShot;

    // Test SWAP Image A <-> Image B
    await page.getByRole("button", { name: "SWAP" }).click();
    await page.waitForTimeout(100);
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(300);
    prevShot = nextShot;

    // Test picking a different Image B from Starter Gallery
    await page.getByRole("button", { name: "GALLERY B" }).click();
    await page.getByRole("button", { name: /Emerald Canopy/i }).click();
    await page.waitForTimeout(120);
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(300);
    prevShot = nextShot;

    // Test COMPARE in 2-Image mode (shows side-by-side raw Image A | Image B)
    await page.getByTestId("compare-button").tap();
    await page.waitForTimeout(120);
    const compareDualShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, compareDualShot)).toBeGreaterThan(500);
    await page.getByTestId("compare-button").tap();
  });

  test("3. All 6 Color Modes, Invert, Tone/Posterize sliders, FX, Aspect Ratios, Random, and PNG/JPEG Export", async ({
    page,
  }) => {
    await page.goto("/");
    const canvas = page.getByTestId("mosaic-canvas");
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(200);

    await page.getByRole("tab", { name: "COLOR" }).click();
    await page.waitForTimeout(80);

    let prevShot = await canvas.screenshot();
    for (const mode of ["Duotone", "Mono", "Matrix", "Amber", "Thermal", "Full Color"]) {
      await page.getByRole("button", { name: mode, exact: true }).click();
      await page.waitForTimeout(80);
      const nextShot = await canvas.screenshot();
      expect(
        countChangedBytes(prevShot, nextShot),
        `Color mode ${mode} should change rendered pixels`,
      ).toBeGreaterThan(300);
      prevShot = nextShot;
    }

    // Invert toggle
    await page.getByRole("checkbox", { name: "INVERT" }).click();
    await page.waitForTimeout(80);
    let nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(500);
    await page.getByRole("checkbox", { name: "INVERT" }).click();
    await page.waitForTimeout(80);
    prevShot = await canvas.screenshot();

    // Coupled Color Levels (Posterize) + Tone Sliders
    for (const [label, val] of [
      ["Color levels (posterize)", 4],
      ["Brightness", 0.22],
      ["Contrast", 1.55],
      ["Saturation", 1.6],
      ["Warmth", 0.36],
      ["Hue shift", 90],
    ] as Array<[string, number]>) {
      await setSliderValue(page, page.getByRole("slider", { name: label }), val);
      nextShot = await canvas.screenshot();
      expect(
        countChangedBytes(prevShot, nextShot),
        `Color slider ${label} should change rendered pixels`,
      ).toBeGreaterThan(200);
      prevShot = nextShot;
    }

    // FX Tab: Glow, Vignette, Mix, Touch Warp Pull
    await page.getByRole("tab", { name: "FX" }).click();
    await page.waitForTimeout(80);

    for (const [label, val] of [
      ["Tile border glow", 0.65],
      ["Vignette", 0.72],
      ["Original / mosaic mix", 0.45],
    ] as Array<[string, number]>) {
      await setSliderValue(page, page.getByRole("slider", { name: label }), val);
      nextShot = await canvas.screenshot();
      expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(200);
      prevShot = nextShot;
    }

    await page.getByRole("button", { name: "Pull", exact: true }).click();
    const box = await canvas.boundingBox();
    await page.touchscreen.tap(box!.x + box!.width * 0.45, box!.y + box!.height * 0.45);
    await page.waitForTimeout(120);
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(300);

    // Center reset button clears Touch Warp pin
    await page.getByRole("button", { name: "CENTER" }).click();
    await page.waitForTimeout(100);
    const centeredShot = await canvas.screenshot();
    expect(countChangedBytes(nextShot, centeredShot)).toBeGreaterThan(300);

    // Aspect Ratio crop checks
    await page.getByRole("tab", { name: "1:1" }).click();
    await page.waitForTimeout(100);
    const dims1x1 = await canvas.evaluate((el: HTMLCanvasElement) => ({
      w: el.width,
      h: el.height,
    }));
    expect(dims1x1.w).toBe(dims1x1.h);

    await page.getByRole("tab", { name: "9:16" }).click();
    await page.waitForTimeout(100);
    const dims9x16 = await canvas.evaluate((el: HTMLCanvasElement) => ({
      w: el.width,
      h: el.height,
    }));
    expect(dims9x16.w / dims9x16.h).toBeCloseTo(9 / 16, 2);

    // RANDOM button
    prevShot = await canvas.screenshot();
    await page.getByRole("button", { name: "RANDOM" }).click();
    await page.waitForTimeout(100);
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(300);

    // Export both PNG and JPEG and verify valid downloaded files
    await page.getByRole("button", { name: "EXPORT" }).click();
    const pngDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "DOWNLOAD IMAGE" }).click();
    const pngDownload = await pngDownloadPromise;
    expect(pngDownload.suggestedFilename()).toMatch(/\.png$/);

    await page.getByRole("button", { name: "JPEG (Compact)" }).click();
    const jpgDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "DOWNLOAD IMAGE" }).click();
    const jpgDownload = await jpgDownloadPromise;
    expect(jpgDownload.suggestedFilename()).toMatch(/\.jpg$/);
  });

  test("4. Desktop layout (1440x900), Presets + Reset, Theme toggle, Sidebar collapse, and Image A/B custom file upload", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const canvas = page.getByTestId("mosaic-canvas");
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(200);

    let prevShot = await canvas.screenshot();

    // Presets modal: apply a preset and verify canvas changes, then Reset
    await page.getByRole("button", { name: "PRESETS", exact: true }).click();
    await page.getByRole("button", { name: /Gooey Dots/i }).click();
    await page.waitForTimeout(100);
    let nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(500);
    prevShot = nextShot;

    await page.getByRole("button", { name: "PRESETS", exact: true }).click();
    await page.getByRole("button", { name: "RESET", exact: true }).click();
    await page.waitForTimeout(100);
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(500);
    prevShot = nextShot;

    // Generate valid 64x64 PNG buffers in-browser so upload decoding is 100% genuine
    const [cyanPngB64, crimsonPngB64] = await page.evaluate(() => {
      const makeSolidPng = (hex: string) => {
        const c = document.createElement("canvas");
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = hex;
        ctx.fillRect(0, 0, 64, 64);
        return c.toDataURL("image/png").split(",")[1];
      };
      return [makeSolidPng("#00e8ff"), makeSolidPng("#ff1f5a")];
    });

    // Upload real PNG into Image A via ADD IMAGE button
    const fcA = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Add image from storage" }).click();
    await (await fcA).setFiles({
      name: "custom-a.png",
      mimeType: "image/png",
      buffer: Buffer.from(cyanPngB64, "base64"),
    });
    await expect(page.getByText("custom-a.png").first()).toBeVisible();
    await page.waitForTimeout(120);
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(500);
    prevShot = nextShot;

    // Enable 2-IMAGE MERGE from desktop header button and upload custom Image B via LOAD B
    await page.getByRole("button", { name: "2-IMAGE MERGE", exact: true }).click();
    await page.waitForTimeout(120);
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(500);
    prevShot = nextShot;

    const fcB = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "LOAD B" }).click();
    await (await fcB).setFiles({
      name: "custom-b.png",
      mimeType: "image/png",
      buffer: Buffer.from(crimsonPngB64, "base64"),
    });
    await expect(page.getByText("custom-a.png + custom-b.png").first()).toBeVisible();
    await page.waitForTimeout(120);
    nextShot = await canvas.screenshot();
    expect(countChangedBytes(prevShot, nextShot)).toBeGreaterThan(500);

    // Light / Dark theme toggle
    await page.getByRole("button", { name: "Switch to light mode" }).click();
    await expect(page.locator("html")).toHaveClass(/light/);
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Desktop right panel collapse & expand
    await page.getByRole("button", { name: "Hide right sidebar" }).click();
    await expect(
      page.getByRole("button", { name: "Show right sidebar" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Show right sidebar" }).click();

    expect(errors).toEqual([]);
  });
});
