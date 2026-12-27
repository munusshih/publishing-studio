// Only the choice is stored. Keep decoded originals available for crop, reuse
// and changing the look on a second occurrence of the same photo.
export const photoFilters = {
  original: ['Original', 'none'],
  mono: ['B&W', 'grayscale(1)'],
  shade: ['Shade', 'brightness(.48)'],
  ink: ['Ink', 'grayscale(1) contrast(1.35)'],
  soft: ['Soft', 'saturate(.55) contrast(.93)'],
  warm: ['Warm', 'sepia(.48)'],
  cyan: ['Blueprint'],
  berry: ['Garnet'],
  moss: ['Olive'],
  sorbet: ['Sorbet'],
  heat: ['Thermal'],
  copy: ['Copier'],
  press: ['Risograph'],
  split: ['RGB split'],
  matrix: ['Dither'],
  posterize: ['Poster'],
};
// Discrete stops shared by SVG swatches and the canvas movie renderer.
const inks = {
  cyan: ['071033', '153a9a', '528bd7', 'e0f5f7'],
  berry: ['300625', '761739', 'dd765b', 'fff0b9'],
  moss: ['182516', '545319', 'abb276', 'fff8d8'],
  sorbet: ['481129', 'ff4213', 'ff93b7', 'ffe4ec'],
  heat: ['120d22', '322db9', '12b3d6', 'ff5154', 'ffd829', 'fff4eb'],
};
export function transfer(look) {
  return inks[look]?.map((c) =>
    [0, 2, 4].map((k) => parseInt(c.slice(k, k + 2), 16)),
  );
}
const maps = Object.fromEntries(
  Object.keys(inks).map((key) => {
    const stops = transfer(key);
    return [
      key,
      Array.from({ length: 256 }, (_, v) => {
        const t = (v * (stops.length - 1)) / 255,
          i = Math.min(stops.length - 2, Math.floor(t));
        return stops[i].map((u, j) => u + (stops[i + 1][j] - u) * (t - i));
      }),
    ];
  }),
);
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Material list and filter buttons only need a thumbnail. Avoid allocating
// a source-sized plate for every look.
export function thumbnail(node, params) {
  let current, previous;
  function update({ src, look }) {
    if (previous?.src === src && previous?.look === look) return;
    previous = { src, look };
    current?.removeAttribute('src');
    const img = (current = new Image());
    img.onload = () => {
      if (current !== img) return;
      const canvas = document.createElement('canvas');
      canvas.width = node.width;
      canvas.height = node.height;
      const zoom = Math.max(node.width / img.width, node.height / img.height);
      const w = img.width * zoom,
        h = img.height * zoom;
      canvas
        .getContext('2d')
        .drawImage(img, (node.width - w) / 2, (node.height - h) / 2, w, h);
      const c = node.getContext('2d');
      c.clearRect(0, 0, node.width, node.height);
      c.drawImage(filteredPhoto(canvas, look), 0, 0);
    };
    img.src = src;
  }
  update(params);
  return {
    update,
    destroy() {
      current = null;
    },
  };
}
const cache = new WeakMap();
export function filteredPhoto(source, look) {
  if (
    !look ||
    look === 'original' ||
    !source ||
    !(source.naturalWidth || source.getContext)
  )
    return source;
  const hit = cache.get(source);
  if (hit?.look === look && hit.src === source.src) return hit.image;
  const image = document.createElement('canvas');
  image.width = source.naturalWidth || source.width;
  image.height = source.naturalHeight || source.height;
  const ctx = image.getContext('2d');
  const css = photoFilters[look][1];
  if (css && 'filter' in ctx) ctx.filter = css;
  ctx.drawImage(source, 0, 0);
  if (!css || !('filter' in ctx)) {
    // Older WebKit has CSS filters but no CanvasRenderingContext2D.filter.
    const pixels = ctx.getImageData(0, 0, image.width, image.height);
    tint(pixels.data, look, image.width);
    ctx.putImageData(pixels, 0, 0);
  }
  cache.set(source, { look, src: source.src, image });
  return image;
}

export function tint(data, look, width = data.length / 4) {
  const map = maps[look],
    step = Math.max(1, Math.round(width / 370)),
    offset = step * 3;
  const copy = look === 'split' ? data.slice() : null;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (map) {
      const c = map[Math.round(gray)];
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
    } else if (look === 'shade') {
      data[i] = r * 0.48;
      data[i + 1] = g * 0.48;
      data[i + 2] = b * 0.48;
    } else if (copy) {
      const x = (i / 4) % width;
      data[i] = copy[i - 4 * Math.min(x, offset)];
      data[i + 2] = copy[i + 2 + 4 * Math.min(width - 1 - x, offset)];
    } else if (look === 'posterize') {
      for (let j = i; j < i + 3; j++) data[j] = Math.round(data[j] / 64) * 64;
    } else if (look === 'matrix' || look === 'copy') {
      const x = Math.floor(((i / 4) % width) / step),
        y = Math.floor(i / 4 / width / step);
      const threshold =
        look === 'matrix' ? 16 * bayer[(y % 4) * 4 + (x % 4)] + 8 : 130;
      data[i] = data[i + 1] = data[i + 2] = gray < threshold ? 19 : 246;
    } else if (look === 'press') {
      const x = (((i / 4) % width) * Math.PI) / (step * 2),
        y = (Math.floor(i / 4 / width) * Math.PI) / (step * 2);
      const a = gray / 255 < 0.5 + 0.24 * (Math.cos(x) + Math.sin(y));
      const z =
        g / 255 <
        0.44 +
          0.23 * (Math.cos(x * 0.72 - y * 0.7) + Math.sin(y * 0.72 + x * 0.7));
      data[i] = a ? (z ? 47 : 28) : 255;
      data[i + 1] = z ? 42 : a ? 67 : 243;
      data[i + 2] = z ? (a ? 82 : 20) : a ? 176 : 210;
    } else if (look === 'warm') {
      data[i] = r * 0.52 + 0.48 * (0.393 * r + 0.769 * g + 0.189 * b);
      data[i + 1] = g * 0.52 + 0.48 * (0.349 * r + 0.686 * g + 0.168 * b);
      data[i + 2] = b * 0.52 + 0.48 * (0.272 * r + 0.534 * g + 0.131 * b);
    } else if (look === 'soft') {
      for (let c = i; c < i + 3; c++)
        data[c] = 127.5 + 0.93 * (data[c] * 0.55 + gray * 0.45 - 127.5);
    } else {
      data[i] =
        data[i + 1] =
        data[i + 2] =
          look === 'ink' ? 127.5 + 1.35 * (gray - 127.5) : gray;
    }
  }
}
