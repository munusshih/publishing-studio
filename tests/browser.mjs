import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(process.env.PREVIEW_URL || "http://127.0.0.1:4321");
  await page.locator(".template-type h1").waitFor();
  await page.getByLabel("Headline", { exact: true }).fill("Made together.");
  await page
    .locator(".template-type h1")
    .filter({ hasText: "Made together." })
    .waitFor();
  assert.equal(await page.locator("details[open]").count(), 0);
  await page
    .getByRole("combobox", { name: "Design", exact: true })
    .selectOption("media");
  await page.locator("#image-fields:not([hidden])").waitFor();
  await page
    .getByRole("combobox", { name: "Design", exact: true })
    .selectOption("announcement");
  assert.equal(
    await page.getByLabel("Headline", { exact: true }).inputValue(),
    "Made together.",
  );
  await page.waitForTimeout(300);
  await page.reload();
  await page.locator(".template-type h1").waitFor();
  assert.equal(
    await page.getByLabel("Headline", { exact: true }).inputValue(),
    "Made together.",
  );
  for (const [format, width, height] of [
    ["feed", 1080, 1350],
    ["story", 1080, 1920],
  ]) {
    await page
      .getByRole("combobox", { name: "Preview format", exact: true })
      .selectOption(format);
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const download = await downloadPromise;
    const path = await download.path();
    const { readFile } = await import("node:fs/promises");
    const bytes = await readFile(path);
    const size = await page.evaluate(async (base64) => {
      const response = await fetch(`data:image/jpeg;base64,${base64}`);
      const bitmap = await createImageBitmap(await response.blob());
      const size = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return size;
    }, bytes.toString("base64"));
    assert.deepEqual(size, { width, height });
    console.log(
      `${format} JPEG: ${size.width} × ${size.height}, ${bytes.length} bytes`,
    );
  }
  // Real native optimization and capture, including non-destructive switching.
  const image = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 3000;
    c.height = 2000;
    const x = c.getContext("2d");
    x.fillStyle = "#b94736";
    x.fillRect(0, 0, 3000, 2000);
    return c.toDataURL("image/png").split(",")[1];
  });
  await page
    .getByRole("combobox", { name: "Design", exact: true })
    .selectOption("media");
  await page
    .locator("#upload-media")
    .setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(image, "base64"),
    });
  await page.locator(".template-media img").waitFor();
  await page.waitForFunction(
    () => document.querySelector(".template-media img")?.naturalWidth === 2160,
  );
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  await downloadPromise;
  await page
    .getByRole("combobox", { name: "Design", exact: true })
    .selectOption("announcement");
  assert.equal(
    await page.getByLabel("Headline", { exact: true }).inputValue(),
    "Made together.",
  );
  await page
    .getByRole("combobox", { name: "Preview format", exact: true })
    .selectOption("feed");
  await page.waitForTimeout(300);
  await mkdir("test-results", { recursive: true });
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Draft recovery, template switching, image optimization, feed/story JPEG export and mobile layout passed.",
  );
} finally {
  await browser.close();
}
