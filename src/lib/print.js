// One screen per source, in slide coordinates. A crop or ink change replaces the
// screen. A moving layout can reuse it unchanged for every frame of a movie.
const screens = new WeakMap();

function canvas(w, h) {
  const node = document.createElement('canvas');
  node.width = w;
  node.height = h;
  return node;
}

export function drawPrint(ctx, paper, source, x, y, width, height, size) {
  const [ink, stock] = paper.colors;
  const key = [ink, stock, x, y, width, height, size.width, size.height].join();
  let screen = screens.get(source);
  if (screen?.key !== key) {
    // Sample the full crop at a half-dot interval. White underneath the photo
    // lets a transparent logo print on bare stock.
    const pitch = 10;
    const step = pitch / 2;
    const sample = canvas(
      Math.ceil(size.width / step),
      Math.ceil(size.height / step),
    );
    const plate = sample.getContext('2d', { willReadFrequently: true });
    plate.fillStyle = '#ffffff';
    plate.fillRect(0, 0, sample.width, sample.height);
    plate.imageSmoothingQuality = 'high';
    plate.scale(1 / step, 1 / step);
    plate.drawImage(source, x, y, width, height);
    const pixels = plate.getImageData(0, 0, sample.width, sample.height).data;
    const sheet = canvas(size.width, size.height);
    const press = sheet.getContext('2d', { alpha: false });
    press.fillStyle = stock;
    press.fillRect(0, 0, sheet.width, sheet.height);
    press.fillStyle = ink;
    // Stagger alternate rows to keep the raster diagonal. Large dots join in
    // shadows and disappear in the highlights.
    for (let row = 0; row <= sheet.height; row += pitch) {
      press.beginPath();
      for (
        let col = row % (2 * pitch) ? step : 0;
        col <= sheet.width;
        col += pitch
      ) {
        const i =
          4 *
          (Math.min(sample.height - 1, row / step) * sample.width +
            Math.min(sample.width - 1, col / step));
        const luma =
          pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;
        const coverage = Math.min(1, (242 - luma) / 215);
        if (coverage <= 0) continue;
        const radius =
          pitch * (0.5 * Math.sqrt(coverage) + 0.13 * coverage ** 4);
        press.moveTo(col + radius, row);
        press.arc(col, row, radius, 0, Math.PI * 2);
      }
      press.fill();
    }
    screen = { key, sheet };
    screens.set(source, screen);
  }
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(screen.sheet, 0, 0);
  ctx.restore();
}

// Fixed grain in slide coordinates, so animated gradients don't flicker.
let grain;
export function drawGrain(ctx, size) {
  if (!ctx.canvas?.ownerDocument) return;
  if (!grain) {
    grain = canvas(256, 256);
    const tile = grain.getContext('2d');
    const image = tile.createImageData(grain.width, grain.height);
    let seed = 357;
    for (let i = 0; i < image.data.length; i += 4) {
      seed = Math.imul(1664525, seed) + 1013904223;
      const tone = 108 + (seed >>> 26) * 0.62;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = tone;
      image.data[i + 3] = 255;
    }
    tile.putImageData(image, 0, 0);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = ctx.createPattern(grain, 'repeat');
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();
}
