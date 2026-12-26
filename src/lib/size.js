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
export function planeScale(shot, size = formats.feed) {
  const maxRatio = shot.landscape ? 1.78 : shot.quad ? 1.36 : 1.58;
  return Math.min(
    1,
    (maxRatio * size.height * (shot.landscape ? (522 / 1200) * 1.25 : 1)) /
      size.width,
  );
}
export function galleryFrame(shot, size) {
  return [
    0,
    0,
    size.width * planeScale(shot, size),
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
  // A pair of landscape strips only a few hundred pixels tall loses most
  // of each subject. Turn the grid on its side in a landscape publication.
  if (
    size.width / size.height >= 1.28 &&
    (layout === 'rows' || layout === 'trio')
  ) {
    const [x, y, w, h] = shot.frame;
    frame = rect([y * 0.8, x * 1.25, h * 0.8, w * 1.25]);
  }
  // Maintain the physical proportions of free prints. Their centers still
  // follow the track across the full width of the output.
  if (
    [
      'arc',
      'fan',
      'deck',
      'spiral',
      'mobile',
      'layers',
      'scatter',
      'dossier',
      'offset',
      'pivot',
      'bloom',
      'helix',
      'echo',
      'weave',
      'stepshelf',
    ].includes(layout)
  ) {
    const [x, y, w, h] = shot.frame,
      scale =
        Math.min(sx, sy) *
        Math.min(1.24, Math.sqrt(Math.max(sx, sy) / Math.min(sx, sy)));
    frame = [
      (x + w / 2) * sx - (w * scale) / 2,
      (y + h / 2) * sy - (h * scale) / 2,
      w * scale,
      h * scale,
    ];
  }
  if (layout === 'layers' && shot.frame[2] >= 1080) frame = rect(shot.frame);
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
  if (shot.polygon)
    projected.polygon = shot.polygon.map(([x, y]) => [x * sx, y * sy]);
  if (size.width > size.height) {
    if (
      ['specimen', 'poster', 'proof'].includes(layout) &&
      (layout !== 'proof' || frame[3] > size.height * 0.3)
    ) {
      // Use a centered plate in a wide spread, including its moving mask.
      const ratio = { specimen: 1.88, poster: 1.95, proof: 2.05 }[layout];
      const max = ratio * frame[3];
      const factor = Math.min(1, max / frame[2]);
      const shrink = ([x, y, w, h]) => [
        (x - size.width / 2) * factor + size.width / 2,
        y,
        w * factor,
        h,
      ];
      projected.frame = shrink(frame);
      if (projected.mask) projected.mask = shrink(projected.mask);
    }
    if (layout === 'ticker' || layout === 'strip') {
      // Tile the extra horizontal area with neighboring prints, rather
      // than stretching each card with the viewport.
      const f = Math.max(0.62, Math.min(1, (1.55 * frame[3]) / frame[2]));
      projected.frame = [
        (frame[0] - size.width / 2) * f + size.width / 2,
        frame[1],
        frame[2] * f,
        frame[3],
      ];
    }
  }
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
