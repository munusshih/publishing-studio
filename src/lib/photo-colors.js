// Ignore transparent cutouts and downweight black borders. Pick a common
// saturated region, then use two values of that hue for a printable pair.
export function photoColors(pixels) {
  const bins = new Map();
  let light = 0,
    count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b, alpha] = pixels.subarray(i, i + 4);
    if (alpha < 160) continue;
    light += 0.299 * r + 0.587 * g + 0.114 * b;
    count++;
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const bin = bins.get(key) || { count: 0, r: 0, g: 0, b: 0, weight: 0 };
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    bin.count++;
    bin.r += r;
    bin.g += g;
    bin.b += b;
    bin.weight += 1 + (chroma * chroma) / 120;
    bins.set(key, bin);
  }
  const lead = [...bins.values()].sort((a, b) => b.weight - a.weight)[0];
  if (!lead) return;
  const rgb = ['r', 'g', 'b'].map((k) => lead[k] / lead.count);
  const lum = 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2];
  const tint = (value, saturation) =>
    '#' +
    rgb
      .map((c) =>
        Math.round(Math.max(0, Math.min(255, value + (c - lum) * saturation)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  return {
    colors: [tint(52, 1.14), tint(214, 0.66)],
    dark: light / count < 123,
  };
}
export function stillPalette(img) {
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const ctx = c.getContext('2d');
  try {
    ctx.drawImage(img, 0, 0, 48, 48);
    return photoColors(ctx.getImageData(0, 0, 48, 48).data);
  } catch {
    // The manual palettes stay available if the browser disallows pixel access.
  }
}
export function samplePhoto(source, onColors) {
  const read = (img) => onColors(stillPalette(img), img);
  if (typeof source !== 'string') {
    read(source);
    return;
  }
  const img = new Image();
  img.onload = () => read(img);
  img.src = source;
  return () => {
    img.onload = null;
  };
}
