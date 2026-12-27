import { formats } from './size.js';
import { drawGrain, drawPrint, printStyles, printMovements } from './print.js';

// Keep the solid paper color as the fallback for every slide. These treatments
// have no timeline of their own. Canvas, previews and exports share the slide clock.
export const gradients = {
  wash: 'Gradient',
  linear: 'Linear',
  halo: 'Halo',
  foil: 'Foil',
};
export const patterns = { drift: 'Drift', rings: 'Rings', pleat: 'Pleats' };
export const palettes = [
  ['#eeeae1', '#c8c0ae'],
  ['#151616', '#474849'],
  ['#3426db', '#9b91ff'],
  ['#f74919', '#ff9674'],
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
  // Shift the two inks together so a low-contrast pair cannot collapse
  // into a single grey when it needs to sit behind white or black text.
  const levels = pair.map((c) => brightness(channels(c)));
  const light = tone === 'light';
  const level = light ? Math.min(...levels) : Math.max(...levels);
  if (light ? level >= 177 : level <= 88) return pair;
  const ratio = light ? (177 - level) / (255 - level) : (level - 88) / level;
  return pair.map((c) => mix(c, light ? '#ffffff' : '#000000', ratio));
}

function mix(color, target, fraction) {
  const end = channels(target);
  return (
    '#' +
    channels(color)
      .map((v, i) =>
        Math.round(v + (end[i] - v) * fraction)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

// Start from the slide's art direction. Use a narrow value range for printing
// underneath a photo, and reserve higher contrast for deliberately chosen inks.
export function swatches(kind, base, sample, tone) {
  const options = [];
  function add(label, pair) {
    const colors = pairForTone(pair, tone);
    if (!options.some((s) => s.colors[0] === colors[0]))
      options.push({ label, colors });
  }
  if (kind !== 'solid') {
    const dark = brightness(channels(base)) < 75;
    const target = dark ? '#edeafc' : '#161025';
    const ink = mix(base, target, dark ? 0.23 : 0.34);
    const other = dark
      ? mix(base, '#697182', 0.68)
      : mix(
          base,
          brightness(channels(base)) > 219 ? '#827968' : '#ffefe3',
          0.52,
        );
    add('Slide color', kind === 'print' ? [ink, base] : [base, other]);
  }
  if (sample) {
    const [shadow, light] = sample.colors;
    const dark = tone === 'dark' || (tone === 'original' && sample.dark);
    const stock = dark
      ? mix(shadow, '#06080a', 0.66)
      : mix(light, '#fffffc', 0.54);
    const pigment = dark ? mix(stock, light, 0.24) : mix(light, shadow, 0.26);
    add(
      'From photo',
      kind === 'solid'
        ? [dark ? shadow : light, stock]
        : dark
          ? [stock, pigment]
          : [pigment, stock],
    );
  }
  // A dark photo on a saturated slide keeps its shadows for the first
  // print proof. The slide's ink is still one swatch away.
  if (
    kind === 'print' &&
    sample?.dark &&
    tone === 'original' &&
    brightness(channels(base)) >= 75
  )
    options.reverse();
  const names = ['Paper', 'Charcoal', 'Ultramarine', 'Vermilion'];
  palettes.forEach(([a, b], i) =>
    add(names[i], kind === 'print' && i === 0 ? [b, a] : [a, b]),
  );
  return options;
}

// Mix photo tones, project colors and contrasting papers. Save the
// chosen hex values, never a palette index.
export function colorIdeas(kind, samples, tone, project = []) {
  const pairs = [];
  function add(a, b) {
    const pair = pairForTone([a, b], tone);
    const count = kind === 'solid' ? 1 : 2;
    if (
      !pairs.some((prev) =>
        prev.slice(0, count).every((c, i) => similarColor(c, pair[i])),
      )
    )
      pairs.push(pair);
  }
  for (const sample of samples) {
    const [shadow, light] = sample.colors;
    const dark = tone === 'dark' || (tone === 'original' && sample.dark);
    const stock = dark
      ? mix(shadow, '#080911', 0.7)
      : mix(light, '#fffcf2', 0.72);
    const mid = mix(shadow, light, dark ? 0.33 : 0.64);
    add(dark ? shadow : light, stock);
    if (kind === 'print') add(shadow, light);
    add(dark ? light : shadow, mid);
    add(stock, mid);
  }
  const papers = [
    ['#173c35', '#91b4a0'],
    ['#fbc8ba', '#f57d52'],
    ['#3831ce', '#aaa2fa'],
    ['#e5ef8d', '#acbf5e'],
    ['#461926', '#ce627e'],
    ['#b9d9fa', '#648bd6'],
    ['#272529', '#736c61'],
    ['#f6eacb', '#c4aa80'],
    ...palettes,
  ];
  // Include colors used elsewhere in this project.
  const picks = [...new Set(project.filter(Boolean))].slice(0, 3);
  for (const [index, [a, b]] of papers.entries()) {
    const color = picks[index];
    if (color) add(color, mix(color, b, 0.56));
    add(a, b);
  }
  // Lead with a match to the image. Deal the rest without replacement.
  const start = samples.length ? 1 : 0;
  for (let i = pairs.length - 1; i > start; i--) {
    const j = start + Math.floor(Math.random() * (i + 1 - start));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return pairs;
}

export function similarColor(a, b) {
  const rgb = channels(b);
  return channels(a).every((c, i) => Math.abs(c - rgb[i]) < 26);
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
  if (paper.style === 'solid') {
    if (
      Object.keys(paper).length !== 2 ||
      !Number.isInteger(paper.margin) ||
      paper.margin < 0 ||
      paper.margin > 200
    )
      bad();
    return;
  }
  const media = paper.style === 'media';
  const print = media && paper.effect === 'print';
  const bounds = media
    ? { x: [0, 100], y: [0, 100], zoom: [100, 200] }
    : { angle: [0, 360], cycles: [1, 4] };
  bounds.margin = [0, 200];
  const fields = media ? ['style', 'assetId', 'effect'] : ['style', 'colors'];
  if (print) {
    fields.push('colors');
    Object.assign(bounds, {
      pitch: [6, 56],
      density: [10, 180],
      cycles: [1, 4],
    });
    if (
      typeof paper.screen === 'string' &&
      Object.hasOwn(printStyles, paper.screen)
    )
      fields.push('screen');
    if (
      typeof paper.movement === 'string' &&
      Object.hasOwn(printMovements, paper.movement)
    )
      fields.push('movement');
  }
  if (
    (!media || print) &&
    (!Array.isArray(paper.colors) ||
      paper.colors.length !== 2 ||
      paper.colors.some(
        (c) => typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c),
      ))
  )
    bad();
  for (const [name, v] of Object.entries(paper)) {
    if (fields.includes(name)) continue;
    if ((!media || print) && name === 'animated' && typeof v === 'boolean')
      continue;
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
          (['image/jpeg', 'image/png'].includes(a.type) ||
            (!print && a.type === 'video/mp4')),
      ) ||
      (!print &&
        paper.effect !== undefined &&
        !['original', 'mono', 'soft', 'dark', 'light'].includes(paper.effect))
    )
      bad();
  } else if (
    (!Object.hasOwn(gradients, paper.style) &&
      !Object.hasOwn(patterns, paper.style)) ||
    typeof paper.style !== 'string'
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

export function paperCrop(paper, source, size = formats.feed) {
  const w = source.videoWidth || source.naturalWidth || source.width;
  const h = source.videoHeight || source.naturalHeight || source.height;
  const pad = paper.effect === 'soft' ? 65 : 0;
  const scale =
    (Math.max((size.width + pad * 2) / w, (size.height + pad * 2) / h) *
      (paper.zoom ?? 100)) /
    100;
  return {
    pad,
    width: w * scale,
    height: h * scale,
    travelX: size.width + pad * 2 - w * scale,
    travelY: size.height + pad * 2 - h * scale,
  };
}

export function defaultAngle(style) {
  return style === 'wash' ? 90 : style === 'foil' ? 78 : 55;
}

export function drawPaper(
  ctx,
  paper,
  base,
  phase,
  source,
  size = formats.feed,
) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size.width, size.height);
  if (!paper || paper.style === 'solid') return;
  if (paper.style !== 'media') {
    drawGraphic(ctx, paper, phase, size);
    return;
  }
  if (!source) return;
  const { pad, width, height, travelX, travelY } = paperCrop(
    paper,
    source,
    size,
  );
  if (!width || !height) return;
  const x = (travelX * (paper.x ?? 50)) / 100 - pad;
  const y = (travelY * (paper.y ?? 50)) / 100 - pad;
  if (paper.effect === 'print')
    return drawPrint(ctx, paper, source, x, y, width, height, size, phase);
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
}
function drawGraphic(ctx, paper, phase, size) {
  const cx = size.width / 2,
    cy = size.height / 2;
  const scale = Math.hypot(cx, cy) / Math.hypot(540, 675);
  const fill = (color) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size.width, size.height);
  };
  const {
    style,
    colors: [a, b],
  } = paper;
  const time = animatedPaper(paper)
    ? (Math.max(0, phase) * (paper.cycles ?? 1)) % 1
    : 0;
  const turn = 2 * Math.PI * time;
  const angle =
    ((paper.angle ?? defaultAngle(style)) * Math.PI) / 180 +
    (style === 'linear' || style === 'foil' ? turn : 0);
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  const span = Math.abs(dx) * cx + Math.abs(dy) * cy;
  if (style === 'wash') {
    // Two broad fields of ink. The boundary travels slowly, with no rotation.
    const offset = 0.31 * Math.sin(turn);
    const g = ctx.createLinearGradient(
      cx - dx * span * (0.58 - offset),
      cy - dy * span * (0.58 - offset),
      cx + dx * span * (0.58 + offset),
      cy + dy * span * (0.58 + offset),
    );
    g.addColorStop(0, a);
    g.addColorStop(0.16, a);
    g.addColorStop(0.84, b);
    g.addColorStop(1, b);
    fill(g);
    drawGrain(ctx, size);
  } else if (style === 'linear' || style === 'foil') {
    const g = ctx.createLinearGradient(
      cx - dx * span,
      cy - dy * span,
      cx + dx * span,
      cy + dy * span,
    );
    const stops =
      style === 'linear' ? [0, 1] : [0, 0.21, 0.36, 0.43, 0.66, 0.91, 1];
    stops.forEach((p, i) => g.addColorStop(p, i % 2 ? b : a));
    fill(g);
  } else if (style === 'halo' || style === 'drift') {
    const t = angle + turn;
    const x = cx + (470 / 540) * cx * Math.cos(t),
      y = cy + (550 / 675) * cy * Math.sin(t);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 1260 * scale);
    g.addColorStop(0, b);
    g.addColorStop(0.12, b);
    g.addColorStop(0.86, a);
    fill(g);
  } else if (style === 'rings') {
    fill(a);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    const x = 255 * Math.cos(angle),
      y = 285 * Math.sin(angle);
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
    ctx.restore();
  } else if (style === 'pleat') {
    fill(a);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.rotate(angle);
    ctx.fillStyle = b;
    for (let i = -11; i < 11; i++) {
      const width = 44 + 39 * Math.sin(i * 0.6 - turn);
      ctx.fillRect(i * 88 - width / 2, -900, width, 1800);
    }
    ctx.restore();
  }
}
