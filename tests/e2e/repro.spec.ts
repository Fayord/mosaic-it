import { expect, test } from "@playwright/test";

function countChangedBytes(a: Buffer, b: Buffer): number {
  const len = Math.min(a.length, b.length);
  let diff = Math.abs(a.length - b.length);
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) diff++;
  }
  return diff;
}

test.describe("Reported v1 bug reproductions (mobile touch)", () => {
  test("Bug A: tapping COMPARE button toggles original image on canvas", async ({ page }) => {
    await page.goto("/");
    const canvas = page.getByTestId("mosaic-canvas");
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(250);

    const mosaicShot = await canvas.screenshot();

    const compareBtn = page.getByTestId("compare-button");
    await compareBtn.tap();
    await page.waitForTimeout(150);

    const afterTapShot = await canvas.screenshot();
    expect(countChangedBytes(mosaicShot, afterTapShot)).toBeGreaterThan(500);

    // Tapping again returns to mosaic
    await compareBtn.tap();
    await page.waitForTimeout(150);
    const backToMosaicShot = await canvas.screenshot();
    expect(countChangedBytes(afterTapShot, backToMosaicShot)).toBeGreaterThan(500);
  });

  test("Bug B: pressing and holding COMPARE button shows original while held and restores on release", async ({
    page,
  }) => {
    await page.goto("/");
    const canvas = page.getByTestId("mosaic-canvas");
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(250);

    const mosaicShot = await canvas.screenshot();

    const compareBtn = page.getByTestId("compare-button");
    const box = await compareBtn.boundingBox();
    expect(box).not.toBeNull();

    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(320);

    const whileHeldShot = await canvas.screenshot();
    expect(countChangedBytes(mosaicShot, whileHeldShot)).toBeGreaterThan(500);

    await page.mouse.up();
    await page.waitForTimeout(150);
    const releasedShot = await canvas.screenshot();
    expect(countChangedBytes(whileHeldShot, releasedShot)).toBeGreaterThan(500);
  });

  test("Bug C: Touch Warp button works with realistic finger tap and warps mosaic visibly after finger lifts", async ({
    page,
  }) => {
    await page.goto("/");
    const canvas = page.getByTestId("mosaic-canvas");
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(250);

    const fxBtn = page.getByTestId("touch-warp-button");
    const btnBox = await fxBtn.boundingBox();
    expect(btnBox).not.toBeNull();

    // Realistic mobile press with 3px natural thumb micro-shift (killed by parent setPointerCapture!)
    await page.mouse.move(btnBox!.x + btnBox!.width / 2, btnBox!.y + btnBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(btnBox!.x + btnBox!.width / 2 + 3, btnBox!.y + btnBox!.height / 2 + 2);
    await page.mouse.up();
    await page.waitForTimeout(100);

    const beforeTouchShot = await canvas.screenshot();

    const cBox = await canvas.boundingBox();
    expect(cBox).not.toBeNull();
    const cx = cBox!.x + cBox!.width * 0.5;
    const cy = cBox!.y + cBox!.height * 0.42;

    // Touch and lift thumb on canvas — warp should remain visible!
    await page.touchscreen.tap(cx, cy);
    await page.waitForTimeout(150);

    const afterTouchLiftShot = await canvas.screenshot();
    expect(countChangedBytes(beforeTouchShot, afterTouchLiftShot)).toBeGreaterThan(500);
  });
});
