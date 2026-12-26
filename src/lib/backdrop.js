// Keep the solid paper color as the fallback for every slide. These treatments
// have no timeline of their own. Canvas, previews and exports share the slide clock.
export const gradients = { linear: 'Linear', halo: 'Halo', foil: 'Foil' };
export const patterns = { drift: 'Drift', rings: 'Rings', pleat: 'Pleats' };
export const palettes = [
  ['#17267f', '#bddcfd'],
  ['#ff5424', '#ffd4ed'],
  ['#374222', '#e1ff65'],
  ['#3c1f35', '#e89458'],
  ['#111212', '#eeeae3'],
];

// Adjust suggested swatches only. Never override colors a designer sets by hand.
const channels = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const brightness = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
export function paperTone(ink) {
  if (!ink) return 'original';
  return brightness(channels(ink)) > 145 ? 'dark' : 'light';
}
export function pairForTone(pair, tone) {
  if (tone === 'original') return pair;
  const target = tone === 'light' ? 177 : 88;
  return pair.map((color) => {
    const rgb = channels(color);
    const level = brightness(rgb);
    if (tone === 'light' ? level >= target : level <= target) return color;
    const end = tone === 'light' ? 255 : 0;
    const ratio = (target - level) / (end - level);
    return (
      '#' +
      rgb
        .map((c) =>
          Math.round(c + (end - c) * ratio)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    );
  });
}

// Older backgrounds encode motion in their style. An explicit choice wins.
export function animatedPaper(paper) {
  return paper.animated ?? Object.hasOwn(patterns, paper.style);
}

export function movingPaper(content, paper) {
  if (!paper) return false;
  return (
    animatedPaper(paper) ||
    (paper.style === 'media' &&
      content.assets.some(
        (a) => a.id === paper.assetId && a.type === 'video/mp4',
      ))
  );
}

export function validatePaper(paper, assets) {
  if (paper === undefined) return;
  const bad = () => {
    throw new Error('Invalid slide background.');
  };
  if (!paper || typeof paper !== 'object' || Array.isArray(paper)) bad();
  const media = paper.style === 'media';
  const bounds = media
    ? { x: [0, 100], y: [0, 100], zoom: [100, 200] }
    : { angle: [0, 360], cycles: [1, 4] };
  bounds.margin = [0, 200];
  const fields = media ? ['style', 'assetId', 'effect'] : ['style', 'colors'];
  for (const [name, v] of Object.entries(paper)) {
    if (fields.includes(name)) continue;
    if (!media && name === 'animated' && typeof v === 'boolean') continue;
    if (
      !Object.hasOwn(bounds, name) ||
      !Number.isInteger(v) ||
      v < bounds[name][0] ||
      v > bounds[name][1]
    )
      bad();
  }
  if (media) {
    if (
      !assets.some(
        (a) =>
          a.id === paper.assetId &&
          ['image/jpeg', 'image/png', 'video/mp4'].includes(a.type),
      ) ||
      (paper.effect !== undefined &&
        !['original', 'mono', 'soft', 'dark', 'light'].includes(paper.effect))
    )
      bad();
  } else if (
    (!Object.hasOwn(gradients, paper.style) &&
      !Object.hasOwn(patterns, paper.style)) ||
    typeof paper.style !== 'string' ||
    !Array.isArray(paper.colors) ||
    paper.colors.length !== 2 ||
    paper.colors.some(
      (c) => typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c),
    )
  )
    bad();
}

// Only frame edge-to-edge compositions. The user's layout and crops stay intact.
const edgeToEdge = new Set([
  'full',
  'inset',
  'overlay',
  'sequence',
  'reverse',
  'carousel',
  'vertical',
  'pan',
  'shuffle',
  'grid',
  'rows',
  'trio',
  'columns',
  'ticker',
  'slices',
  'iris',
  'weave',
  'shutters',
]);
export function marginOf(slide) {
  if (!slide.backdrop || !slide.layout || slide.layout === 'project') return 0;
  if (slide.backdrop.margin != null) return slide.backdrop.margin;
  if (slide.layoutOptions?.[slide.layout]?.size < 100) return 0;
  const single =
    slide.materials?.filter(Boolean).length === 1 &&
    !['center', 'poster', 'chapter'].includes(slide.layout);
  return single || edgeToEdge.has(slide.layout)
    ? 78 - Math.round((slide.gap || 0) / 2)
    : 0;
}

export function backdropAsset(content, slide) {
  return slide.backdrop?.style === 'media'
    ? content.assets.find((a) => a.id === slide.backdrop.assetId)
    : undefined;
}

export function paperCrop(paper, source) {
  const w = source.videoWidth || source.naturalWidth || source.width;
  const h = source.videoHeight || source.naturalHeight || source.height;
  const pad = paper.effect === 'soft' ? 65 : 0;
  const scale =
    (Math.max((1080 + pad * 2) / w, (1350 + pad * 2) / h) *
      (paper.zoom ?? 100)) /
    100;
  return {
    pad,
    width: w * scale,
    height: h * scale,
    travelX: 1080 + pad * 2 - w * scale,
    travelY: 1350 + pad * 2 - h * scale,
  };
}

export function drawPaper(ctx, paper, base, phase, source) {
  const fill = (color) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1080, 1350);
  };
  fill(base);
  if (!paper) return;
  if (paper.style === 'media') {
    if (!source) return;
    const { pad, width, height, travelX, travelY } = paperCrop(paper, source);
    if (!width || !height) return;
    const x = (travelX * (paper.x ?? 50)) / 100 - pad;
    const y = (travelY * (paper.y ?? 50)) / 100 - pad;
    ctx.save();
    if (paper.effect === 'mono') ctx.filter = 'grayscale(1)';
    if (paper.effect === 'dark') ctx.filter = 'brightness(0.4)';
    if (paper.effect === 'light')
      ctx.filter = 'invert(1) brightness(0.32) invert(1)';
    if (pad)
      ctx.filter =
        'blur(' + Math.max(1, Math.round(22 * ctx.getTransform().a)) + 'px)';
    ctx.drawImage(source, x, y, width, height);
    ctx.restore();
    return;
  }
  const {
    style,
    colors: [a, b],
  } = paper;
  const time = animatedPaper(paper)
    ? (Math.max(0, phase) * (paper.cycles ?? 1)) % 1
    : 0;
  const turn = 2 * Math.PI * time;
  const angle =
    ((paper.angle ?? (style === 'foil' ? 78 : 55)) * Math.PI) / 180 +
    (style === 'linear' || style === 'foil' ? turn : 0);
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  const span = Math.abs(dx) * 540 + Math.abs(dy) * 675;
  if (style === 'linear' || style === 'foil') {
    const g = ctx.createLinearGradient(
      540 - dx * span,
      675 - dy * span,
      540 + dx * span,
      675 + dy * span,
    );
    const stops =
      style === 'linear' ? [0, 1] : [0, 0.21, 0.36, 0.43, 0.66, 0.91, 1];
    stops.forEach((p, i) => g.addColorStop(p, i % 2 ? b : a));
    fill(g);
  } else if (style === 'halo' || style === 'drift') {
    const t = angle + turn;
    const x = 540 + 470 * Math.cos(t),
      y = 675 + 550 * Math.sin(t);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 1260);
    g.addColorStop(0, b);
    g.addColorStop(0.12, b);
    g.addColorStop(0.86, a);
    fill(g);
  } else if (style === 'rings') {
    fill(a);
    const x = 540 + 255 * Math.cos(angle),
      y = 675 + 285 * Math.sin(angle);
    // A repeated pair of circles crosses the center on the loop boundary.
    ctx.fillStyle = b;
    for (let i = 0; i <= 9; i++) {
      const r = 174 * (i + time);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      if (r > 86) {
        ctx.moveTo(x + r - 86, y);
        ctx.arc(x, y, r - 86, 0, Math.PI * 2, true);
      }
      ctx.fill('evenodd');
    }
  } else if (style === 'pleat') {
    fill(a);
    ctx.save();
    ctx.translate(540, 675);
    ctx.rotate(angle);
    ctx.fillStyle = b;
    for (let i = -11; i < 11; i++) {
      const width = 44 + 39 * Math.sin(i * 0.6 - turn);
      ctx.fillRect(i * 88 - width / 2, -900, width, 1800);
    }
    ctx.restore();
  }
}
