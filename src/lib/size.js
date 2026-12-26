// Slide positions are stored in the original 4:5 design space. Only the
// projection changes so a round trip through another size is lossless.
export const formats = {
  feed: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
  wide: { width: 1920, height: 1080 },
  portrait: { width: 1080, height: 1440 },
  landscape: { width: 1440, height: 1080 },
  print: { width: 1080, height: 1620 },
  photo: { width: 1620, height: 1080 },
};
export const sizeOf = (content) => content?.canvas ?? formats.feed;
export const sameSize = (a, b) => a.width === b.width && a.height === b.height;
export function ratioLabel({ width, height }) {
  let a = width,
    b = height;
  while (b) [a, b] = [b, a % b];
  return width / a + ':' + height / a;
}
export function sizeError(size) {
  const { width, height } = size || {};
  if (
    ![width, height].every(
      (n) => Number.isInteger(n) && n >= 320 && n <= 2160 && n % 2 === 0,
    )
  )
    return 'Use even pixel sizes from 320 to 2160.';
  if (width / height < 0.4 || width / height > 2.5)
    return 'Choose a ratio between 2:5 and 5:2.';
  return '';
}
export function filePrefix(content) {
  const size = sizeOf(content);
  if (sizeError(size)) throw Error('Invalid export size.');
  return (
    (Object.keys(formats).find((name) => sameSize(formats[name], size)) ||
      size.width + 'x' + size.height) + '-'
  );
}

export function axes(size = formats.feed) {
  const sx = size.width / formats.feed.width,
    sy = size.height / formats.feed.height;
  return { sx, sy, unit: Math.min(sx, sy) };
}

// Texture coordinates follow the short edge of a vertical reel.
export function galleryFrame(shot, size) {
  return [
    0,
    0,
    size.width,
    shot.landscape ? size.height * (522 / 1200) * 1.25 : size.height,
  ];
}

export function fitShot(shot, layout, size = formats.feed) {
  if (sameSize(size, formats.feed)) return shot;
  const { sx, sy, unit } = axes(size);
  const rect = ([x, y, w, h]) => {
    // Snap shared integer edges together without quantizing continuous motion.
    const edge = (v, s) => (Number.isInteger(v) ? Math.round(v * s) : v * s);
    const left = edge(x, sx),
      top = edge(y, sy);
    return [left, top, edge(x + w, sx) - left, edge(y + h, sy) - top];
  };
  let frame = rect(shot.frame);
  if (
    (layout === 'overlay' && shot.i === 0) ||
    (layout === 'inset' && shot.i === 1)
  ) {
    const [x, y, w, h] = shot.frame;
    frame = [
      (x + w / 2) * sx - (w * unit) / 2,
      (y + h / 2) * sy - (h * unit) / 2,
      w * unit,
      h * unit,
    ];
  }
  const projected = { ...shot, frame };
  if (shot.mask) projected.mask = rect(shot.mask);
  if (shot.circle) {
    const [x, y, r] = shot.circle;
    const dx = Math.max(x, 1080 - x),
      dy = Math.max(y, 1350 - y);
    projected.circle = [
      x * sx,
      y * sy,
      (r * Math.hypot(dx * sx, dy * sy)) / Math.hypot(dx, dy),
    ];
  }
  return projected;
}

export function artworkTransform(art, size) {
  const { sx, sy, unit } = axes(size);
  const x = ((art.x || 0) + 150) * sx - 150,
    y = ((art.y || 0) + 150) * sy - 150;
  return `translate(${x}px,${y}px) rotate(${art.rotation}deg) scale(${art.scale * unit})`;
}
export function textTransform([x, y], size) {
  const { sx, sy, unit } = axes(size);
  return (x * sx) / unit + 'px ' + (y * sy) / unit + 'px';
}
