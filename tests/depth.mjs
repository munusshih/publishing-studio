// Compare the color actually rendered by Chrome with the card selected on
// the canvas. Deliberately overlap six solid calibration cards. Boundary
// pixels with fractional sample coverage aren't reliable color identities.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
const bundle = await build({
  bundle: true,
  write: false,
  format: 'iife',
  stdin: {
    contents: `
import {drawLayout,placements} from "./src/lib/layouts.js";
import {materialAt} from "./src/lib/canvas-edit.js";
import {depthAt} from "./src/lib/gallery.js";
Object.assign(window,{hit:materialAt,shots:placements,depth:depthAt,draw:drawLayout});
`,
    resolveDir: process.cwd(),
  },
});
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const report = await page.evaluate(() => {
    if (!document.createElement('canvas').getContext('webgl'))
      throw Error('This test requires WebGL.');
    const src = Array.from({ length: 6 }, (_, i) => {
      const c = document.createElement('canvas');
      c.width = 240;
      c.height = 300;
      const ctx = c.getContext('2d');
      // A mixed sample at an antialiased edge cannot equal another card.
      ctx.fillStyle =
        'rgb(' +
        [1, 2, 4].map((bit) => ((i + 1) & bit ? 255 : 0)).join(',') +
        ')';
      ctx.fillRect(0, 0, 240, 300);
      return c;
    });
    const out = document.createElement('canvas');
    const ctx = out.getContext('2d', { willReadFrequently: true });
    let report = { log: [] };
    for (const layout of ['gallery', 'reel', 'drum', 'orbit', 'domino']) {
      for (const fitted of [false, true]) {
        let error = 0,
          total = 0;
        for (const [width, height] of [
          [540, 675],
          [960, 540],
        ]) {
          const size = { width, height };
          out.width = width;
          out.height = height;
          const slide = {
            layout,
            gap: fitted ? 20 : 0,
            materials: src.map((_, i) => ({
              assetId: '' + i,
              fit: fitted ? 'contain' : 'cover',
              radius: fitted ? 35 : 0,
              x: i % 2 ? 0.2 : 0.8,
            })),
            layoutOptions: { [layout]: { size: 138, spread: 62 } },
            motion: 'linear',
            duration: 10,
          };
          for (const t of [0.05, 0.21, 0.58, 1.08, 1.45, 2.36]) {
            window.draw(ctx, slide, src, '#ffffff', t, null, size);
            const pix = ctx.getImageData(0, 0, width, height).data;
            const shots = window.shots(slide, t / 10);
            for (let y = 17; y < height; y += 29)
              for (let x = 21; x < width; x += 31) {
                const X = ((x + 0.5) * 1080) / width,
                  Y = ((y + 0.5) * 1350) / height;
                if (
                  shots.filter((s) =>
                    Number.isFinite(window.depth(s, X, Y, size)),
                  ).length < 2
                )
                  continue;
                const i = window.hit(slide, t, X, Y, (i) => src[i], size)?.i;
                const offset = (y * width + x) * 4;
                const [r, g, b] = pix.subarray(offset, offset + 3);
                if ([r, g, b].some((v) => v !== 0 && v !== 255)) continue;
                const color = (r + 2 * g + 4 * b) / 255;
                if (!color || color === 7) continue;
                total++;
                if (color !== i + 1) {
                  error++;
                  if (report.log.length < 6)
                    report.log.push([
                      layout,
                      x,
                      y,
                      t,
                      i,
                      color - 1,
                      shots
                        .map((s) => +window.depth(s, X, Y, size).toFixed(5))
                        .filter(Number.isFinite),
                    ]);
                }
              }
          }
        }
        report[layout + (fitted ? 'Fit' : '')] = { total, error };
      }
    }
    return report;
  });
  console.log(report);
  for (const [key, value] of Object.entries(report)) {
    if (key === 'log') continue;
    assert.ok(value.total > 100, key);
    assert.equal(value.error, 0, key);
  }
} finally {
  await browser.close();
}
