// One screen per source, in slide coordinates. A crop or ink change replaces the
// screen. A moving layout can reuse it unchanged for every frame of a movie.
export const printStyles = {
  dots: 'Halftone',
  rule: 'Lines',
  hatch: 'Etch',
  wave: 'Engrave',
  tile: 'Mosaic',
  ring: 'Rings',
  weave: 'Weave',
  facet: 'Fold',
  bars: 'Bars',
  diamond: 'Argyle',
  cross: 'Crosses',
  star: 'Spark',
  type: 'Type',
};
export const printMovements = { drift: 'Drift', push: 'Zoom', step: 'Step' };
function mark(c, style, x, y, p, d, row, col) {
  const h = p / 2,
    r = h * Math.sqrt(d),
    b = h * d;
  function polygon(...a) {
    c.moveTo(x + a[0], y + a[1]);
    for (let i = 2; i < a.length; i += 2) c.lineTo(x + a[i], y + a[i + 1]);
    c.closePath();
  }
  switch (style) {
    case 'rule':
      c.rect(x - h, y - b, p + 0.5, 2 * b);
      break;
    case 'bars':
      c.rect(x - b, y - h, b * 2, p + 0.5);
      break;
    case 'tile':
      c.rect(x - r, y - r, r * 2, r * 2);
      break;
    case 'diamond':
      polygon(0, -r * 1.4, r * 1.4, 0, 0, r * 1.4, -r * 1.4, 0);
      break;
    case 'wave': {
      const f = (v) => h * 0.54 * Math.sin(v * 0.88 + row * 0.24);
      const a = y + f(col),
        z = y + f(col + 1);
      c.moveTo(x, a - b);
      c.lineTo(x + p + 0.5, z - b);
      c.lineTo(x + p + 0.5, z + b);
      c.lineTo(x, a + b);
      c.closePath();
      break;
    }
    case 'hatch':
      polygon(-h, h - b, -h, h + b, h, -h + b, h, -h - b);
      break;
    case 'weave': {
      const sign = (row + col) % 2 ? 1 : -1;
      polygon(
        -h,
        sign * h - b,
        -h,
        sign * h + b,
        h,
        -sign * h + b,
        h,
        -sign * h - b,
      );
      break;
    }
    case 'ring':
      c.moveTo(x + h, y);
      c.arc(x, y, h, 0, Math.PI * 2);
      c.moveTo(x + h - b, y);
      c.arc(x, y, h - b, 0, Math.PI * 2, true);
      break;
    case 'facet': {
      const k = (row + col) % 2 ? -1 : 1;
      polygon(-r, k * r, r, k * r, k * r, -k * r);
      if (d > 0.52) {
        const a = h * Math.sqrt((d - 0.52) / 0.48);
        polygon(-a, -k * a, a, -k * a, -k * a, k * a);
      }
      break;
    }
    case 'cross':
      c.rect(x - h, y - b * 0.65, p, 1.3 * b);
      c.rect(x - b * 0.65, y - h, 1.3 * b, p);
      break;
    case 'star':
      polygon(-h, 0, -b, -b, 0, -h, b, -b, h, 0, b, b, 0, h, -b, b);
      break;
    case 'type':
      c.fillText(' .:+=xXM#@'[Math.ceil(d * 9)], x, y);
      break;
    default: {
      const radius = r + 0.13 * p * d ** 4;
      c.moveTo(x + radius, y);
      c.arc(x, y, radius, 0, Math.PI * 2);
    }
  }
}
const screens = new WeakMap();

function canvas(w, h) {
  const node = document.createElement('canvas');
  node.width = w;
  node.height = h;
  return node;
}

export function drawPrint(
  ctx,
  paper,
  source,
  x,
  y,
  width,
  height,
  size,
  phase = 0,
) {
  const [ink, stock] = paper.colors;
  const { screen: style = 'dots', density = 100, pitch = 10 } = paper;
  const key = [
    ink,
    stock,
    style,
    density,
    pitch,
    x,
    y,
    width,
    height,
    size.width,
    size.height,
  ].join();
  let screen = screens.get(source);
  if (screen?.key !== key) {
    // Sample the full crop at a half-dot interval. White underneath the photo
    // lets a transparent logo print on bare stock.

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
    press.font = 'bold ' + pitch + 'px monospace';
    press.textAlign = 'center';
    press.textBaseline = 'middle';
    for (let r = 0; r <= Math.ceil(sheet.height / pitch); r++) {
      press.beginPath();
      const offset = style === 'dots' && r % 2 ? 1 : 0;
      for (let k = 0; k <= Math.ceil(sheet.width / pitch); k++) {
        const u = 2 * k + offset,
          v = r * 2;
        const i =
          4 *
          (Math.min(sample.height - 1, v) * sample.width +
            Math.min(sample.width - 1, u));
        const luma =
          pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;
        const d = Math.min(1, (((242 - luma) / 215) * density) / 100);
        if (d > 0) mark(press, style, u * step, v * step, pitch, d, r, k);
      }
      press.fill();
    }
    screen = { key, sheet };
    screens.set(source, screen);
  }
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  if (paper.animated) {
    const t = (phase * (paper.cycles ?? 1)) % 1;
    const theta =
      2 * Math.PI * (paper.movement === 'step' ? Math.floor(t * 8) / 8 : t);
    const drift = paper.movement !== 'push';
    const z = drift ? 1.13 : 1 + 0.17 * (1 - Math.cos(theta));
    ctx.translate(
      size.width * ((1 - z) / 2 + (drift ? 0.06 * Math.sin(theta) : 0)),
      size.height * ((1 - z) / 2 + (drift ? 0.054 * Math.cos(theta) : 0)),
    );
    ctx.scale(z, z);
  }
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
