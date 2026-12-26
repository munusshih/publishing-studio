// Only the choice is stored. Keep decoded originals available for crop, reuse
// and changing the look on a second occurrence of the same photo.
export const photoFilters = {
  original: ['Original', 'none'],
  mono: ['B&W', 'grayscale(1)'],
  ink: ['Ink', 'grayscale(1) contrast(1.35)'],
  soft: ['Soft', 'saturate(.55) contrast(.93)'],
  warm: ['Warm', 'sepia(.48)'],
};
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
  if ('filter' in ctx) ctx.filter = photoFilters[look][1];
  ctx.drawImage(source, 0, 0);
  if (!('filter' in ctx)) {
    // Older WebKit has CSS filters but no CanvasRenderingContext2D.filter.
    const pixels = ctx.getImageData(0, 0, image.width, image.height);
    tint(pixels.data, look);
    ctx.putImageData(pixels, 0, 0);
  }
  cache.set(source, { look, src: source.src, image });
  return image;
}

export function tint(data, look) {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (look === 'warm') {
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
