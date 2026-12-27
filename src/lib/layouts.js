import {
  captionProgress,
  validatePoster,
  posterFrame,
  typeMotionOf,
  revealFor,
  validTypeMotion,
} from './poster-motion.js';
import { filteredPhoto, photoFilters } from './photo-filters.js';
import { templateFields, validTextFit } from './lettering.js';
import { formats, fitShot, axes } from './size.js';
import { drawPaper, marginOf, movingPaper, validatePaper } from './backdrop.js';
import { details, detailOption, visibleMark } from './marks.js';
import {
  controlsFor,
  optionsOf,
  reversePath,
  setOptions,
  validateOptions,
} from './layout-options.js';
import {
  arrange,
  motionNames,
  drawType,
  withType,
  hasTitle,
  titleOf,
  supportsCaption,
} from './choreography.js';
import { composeStudy, studies } from './studies.js';
import { editions, composeEdition } from './editions.js';
import { printMotion } from './print-motion.js';
import { drawGallery } from './gallery.js';

import {
  kineticNames,
  initialCards,
  textOnly,
  validateText,
  drawKinetic,
  drawLayers,
} from './kinetic.js';
// Layouts are variations within the publication, in 1080 × 1350 feed pixels.
// Switching the visible frames never changes the underlying material list.
const page = [0, 0, 1080, 1350];
export const layouts = {
  layers: { name: 'Layers', frames: [page] },
  ...Object.fromEntries(
    Object.entries(editions).map(([id, [name]]) => [
      id,
      { name, cycle: true, frames: [page] },
    ]),
  ),
  ...Object.fromEntries(
    Object.entries(kineticNames).map(([id, name]) => [
      id,
      { name, frames: [] },
    ]),
  ),
  project: { name: 'Text', frames: [] },
  center: { name: 'Center', frames: [[60, 75, 960, 1200]] },
  full: { name: 'Full', frames: [page] },
  inset: { name: 'Inset', frames: [page, [60, 195, 960, 960]] },
  overlay: { name: 'Overlay', frames: [[140, 60, 800, 500], page] },
  sequence: { name: 'Sequence', cycle: true, frames: [page] },
  reverse: { name: 'Ping-pong', cycle: true, frames: [page] },
  pan: { name: 'Pan', cycle: true, frames: [page] },
  carousel: { name: 'Horizontal', cycle: true, frames: [page] },
  vertical: { name: 'Vertical', cycle: true, frames: [page] },
  gallery: { name: '3D gallery', cycle: true, frames: [page] },
  arc: { name: 'Arc', cycle: true, frames: [page] },
  deck: { name: 'Card deck', cycle: true, frames: [page] },
  reel: { name: 'Vertical reel', cycle: true, frames: [page] },
  strip: {
    name: 'Filmstrip',
    cycle: true,
    frames: [
      [0, 230, 195, 890],
      [195, 230, 690, 890],
      [885, 230, 195, 890],
    ],
  },
  shuffle: {
    name: 'Grid cuts',
    cycle: true,
    frames: [
      [0, 0, 540, 675],
      [540, 0, 540, 675],
      [0, 675, 540, 675],
      [540, 675, 540, 675],
    ],
  },
  fan: { name: 'Fan', cycle: true, frames: [page] },
  helix: { name: 'Helix', cycle: true, frames: [page] },
  echo: { name: 'Echo', cycle: true, frames: [page] },
  shutters: { name: 'Steps', cycle: true, frames: [page] },
  ...Object.fromEntries(
    Object.entries(motionNames).map(([id, name]) => [
      id,
      { name, cycle: true, frames: [page] },
    ]),
  ),
  rows: {
    name: 'Stack',
    frames: [
      [0, 0, 1080, 675],
      [0, 675, 1080, 675],
    ],
  },
  columns: {
    name: 'Split',
    frames: [
      [0, 0, 540, 1350],
      [540, 0, 540, 1350],
    ],
  },
  trio: {
    name: 'Trio',
    frames: [
      [0, 0, 1080, 675],
      [0, 675, 380, 675],
      [380, 675, 700, 675],
    ],
  },
  grid: {
    name: 'Grid',
    frames: [
      [0, 0, 540, 675],
      [540, 0, 540, 675],
      [0, 675, 540, 675],
      [540, 675, 540, 675],
    ],
  },
};
export const motions = {
  smooth: 'Smooth',
  linear: 'Linear',
  glide: 'Glide',
  none: 'Original',
  steps: 'Stepped',
  freeze: 'Still frame',
};
export const mediaLayout = (slide) =>
  Boolean(slide.layout && slide.layout !== 'project');
export const durationOf = (slide) => slide.duration ?? 6;
const movingRow = [
  ...Object.keys(editions).filter((id) => !['scatter', 'cadence'].includes(id)),
  ...Object.keys(motionNames),
  'carousel',
  'vertical',
  'gallery',
  'arc',
  'deck',
  'reel',
  'strip',
  'fan',
  'helix',
  'echo',
  'shutters',
];
export const isCarousel = (s) => movingRow.includes(s.layout);
export function playbackTime(slide, seconds) {
  const d = durationOf(slide);
  if (slide.motion === 'freeze' || !slide.speed || slide.speed === 1)
    return seconds;
  return (seconds * slide.speed) % d;
}
function scaledFrame([x, y, w, h], o) {
  const scale = (o.size ?? 100) / 100;
  return [
    x + (w * (1 - scale)) / 2 + 10.8 * (o.offsetX || 0),
    y + (h * (1 - scale)) / 2 + 13.5 * (o.offsetY || 0),
    w * scale,
    h * scale,
  ];
}
function gridFrames(layout, o) {
  const x =
      o.split == null
        ? layout === 'trio'
          ? 380
          : 540
        : Math.round(o.split * 10.8),
    y = Math.round((o.row ?? 50) * 13.5);
  if (layout === 'rows')
    return [
      [0, 0, 1080, y],
      [0, y, 1080, 1350 - y],
    ];
  if (layout === 'columns')
    return [
      [0, 0, x, 1350],
      [x, 0, 1080 - x, 1350],
    ];
  const bottom = [
    [0, y, x, 1350 - y],
    [x, y, 1080 - x, 1350 - y],
  ];
  if (layout === 'trio') return [[0, 0, 1080, y], ...bottom];
  return [[0, 0, x, y], [x, 0, 1080 - x, y], ...bottom];
}
export function layerSize(i, total) {
  return total <= 1 ? 76 : Math.round(38 + (i / (total - 1)) * 62);
}
// Capture implicit sizes before changing stack order or item count. A
// layer must not jump in size when its neighbour moves or is deleted.
export function pinLayers(slide) {
  if (slide.layout !== 'layers') return;
  const items = slide.materials || [];
  items.forEach((item, i) => {
    if (item) item.layerSize ??= layerSize(i, items.length);
  });
}
export function addFrontLayers(slide, from) {
  if (slide.layout !== 'layers' || !from) return from;
  const items = slide.materials;
  const added = items.splice(from);
  added.forEach((item, i) => {
    if (item)
      item.layerSize ??= Math.max(
        22,
        Math.min(56, (items[0]?.layerSize ?? 76) - 12) - i * 5,
      );
  });
  items.unshift(...added.reverse());
  return 0;
}
export function duplicateLayer(slide, i) {
  const items = slide.materials;
  if (slide.layout !== 'layers' || !items[i] || items.length >= 20) return;
  pinLayers(slide);
  const copy = structuredClone(items[i]);
  copy.layerSize = Math.max(5, Math.round(copy.layerSize * 0.8));
  copy.layerX = copy.layerY = 0;
  items.splice(i, 0, copy);
}
export function framesOf(slide) {
  const o = optionsOf(slide);
  const count = slide.materials?.length || 0;
  if (slide.layout === 'layers') {
    return Array.from({ length: Math.max(1, count) }, (_, i) => {
      const m = slide.materials?.[i];
      const factor =
        ((m?.layerSize ?? layerSize(i, count)) * (o.size ?? 100)) / 10000;
      const w = 1080 * factor,
        h = 1350 * factor;
      return [
        (1080 - w) * 0.5 + 10.8 * ((o.offsetX || 0) + (m?.layerX || 0)),
        (1350 - h) * 0.5 + 13.5 * ((o.offsetY || 0) + (m?.layerY || 0)),
        w,
        h,
      ];
    });
  }
  if (slide.layout === 'overlay') {
    const w = slide.overlayWidth ?? 800,
      h = w * (slide.fullHeight ? 1.25 : 0.625);
    return [
      [
        (1080 - w) / 2 + 10.8 * (o.offsetX || 0),
        (1350 - h) * (slide.overlayY ?? 0.5),
        w,
        h,
      ],
      ...Array(Math.max(1, count - 1)).fill(page),
    ];
  }
  if (layouts[slide.layout]?.cycle) return Array(Math.max(1, count)).fill(page);
  if (['rows', 'grid', 'columns', 'trio'].includes(slide.layout)) {
    const result = gridFrames(slide.layout, o);
    if (slide.cuts && ['rows', 'grid'].includes(slide.layout))
      while (result.length < count) result.push(result.at(-1));
    return result;
  }
  if (slide.layout === 'inset') {
    const [w, h] = [
      [960, 960],
      [784, 980],
      [960, 600],
    ][o.shape || 0];
    return [page, scaledFrame([(1080 - w) / 2, (1350 - h) / 2, w, h], o)];
  }
  return layouts[slide.layout || 'project'].frames.map((f) =>
    scaledFrame(f, o),
  );
}
export function fitOf(slide, index) {
  return (
    slide.materials?.[index]?.fit ||
    (slide.layout === 'center' ||
    (slide.layout === 'layers' &&
      (slide.materials[index]?.layerSize ??
        layerSize(index, slide.materials.length)) < 100) ||
    (slide.layout === 'overlay' && index === 0) ||
    (slide.layout === 'inset' && index === 1)
      ? 'contain'
      : 'cover')
  );
}
// Default to keeping the subject in view on mismatched formats. Explicit
// Fill is always honored. Use the same decision for rendering and gestures.
export function renderFit(slide, index, w, h, sw, sh) {
  const slot = slide.materials?.[index];
  const mode = fitOf(slide, index);
  if (slot?.fit || slot?.browserFrame || mode === 'contain') return mode;
  const mismatch = (w * sh) / (h * sw);
  return mismatch > 1.78 || mismatch < 0.45 ? 'contain' : mode;
}

// Release a tight crop continuously. A changing plate must never pop from
// cover to contain in a single frame. Manual Fit, Fill and Zoom stay exact.
export function photoScale(
  slide,
  i,
  w,
  h,
  sw,
  sh,
  fit = renderFit(slide, i, w, h, sw, sh),
) {
  const m = slide.materials[i];
  const low = Math.min(w / sw, h / sh),
    high = Math.max(w / sw, h / sh);
  let scale = fit === 'contain' ? low : high;
  if (
    fit === 'contain' &&
    !m.fit &&
    !m.browserFrame &&
    fitOf(slide, i) === 'cover' &&
    low > 0
  ) {
    const limit = w / sw > h / sh ? 1.78 : 1 / 0.45;
    const t = Math.max(0, Math.min(1, (high / low - limit) / 0.72));
    scale = low * (1 + (limit - 1) * (1 - t * t * (3 - 2 * t)));
  }
  return scale * (m.zoom || 1);
}
function hasTypeAnimation(content, slide) {
  if (
    slide.textLayers?.some(
      (l, i) => l.text.trim() && typeMotionOf(slide, 'layer' + i),
    )
  )
    return true;
  if (
    hasTitle(slide) &&
    typeMotionOf(slide, 'title') &&
    titleOf({ ...slide, projectTitle: content.title })
  )
    return true;
  if (
    supportsCaption(slide.layout) &&
    slide.materials?.some(
      (m, i) => m?.label?.trim() && typeMotionOf(slide, 'caption', i),
    )
  )
    return true;
  return details[slide.layout]?.some(
    (key) =>
      typeMotionOf(slide, key) && visibleMark(optionsOf(slide), key, slide),
  );
}
export function isMoving(content, slide) {
  return (
    slide.motion !== 'freeze' &&
    (textOnly(slide) ||
      (mediaLayout(slide) &&
        Boolean(
          hasTypeAnimation(content, slide) ||
          (slide.detailZoom && slide.materials?.some(Boolean)),
        )) ||
      movingPaper(content, slide.backdrop) ||
      (mediaLayout(slide) &&
        (beatsOf(slide).length > 1 ||
          (slide.layout === 'chapter' && slide.materials?.some(Boolean)) ||
          (slide.layout === 'ticker' && slide.materials?.some(Boolean)) ||
          (slide.layout === 'pan' && slide.materials?.some(Boolean)) ||
          framesOf(slide).some((_, i) =>
            content.assets.some(
              (a) =>
                a.id === slide.materials?.[i]?.assetId &&
                a.type === 'video/mp4',
            ),
          ))))
  );
}
export function setLayout(slide, layout, title) {
  const changed = slide.layout !== layout;
  if (changed && slide.motion === 'freeze')
    changeMotion(slide, slide.stillMotion || 'smooth');
  if (changed) delete slide.cutPose;
  slide.layout = layout;
  if (changed && !slide.layoutOptions?.[layout]) {
    const initial = {};
    for (const key of details[layout] || []) {
      if (['counter', 'total', 'rule'].includes(key))
        initial[detailOption(key)] = 1;
    }
    if (controlsFor[layout]?.variation) initial.variation = 1;
    if (layout === 'deck') initial.border = 0;
    if (Object.keys(initial).length) setOptions(slide, initial);
  }
  if (textOnly(slide)) slide.textCards ??= initialCards(slide, title);
  if (layout !== 'project') slide.motion ??= 'smooth';
  slide.materials ||= slide.assetId
    ? [{ assetId: slide.assetId, ...slide.focal }]
    : [];
}
// Move a complete entry, including its crop, timing and website options.
export function moveMaterial(slide, from, to) {
  const items = slide.materials || [];
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    !items[from] ||
    from === to ||
    to < 0 ||
    to >= Math.max(items.length, framesOf(slide).length)
  )
    return false;
  pinLayers(slide);
  while (items.length <= to) items.push(null);
  if (items[to] === null) [items[from], items[to]] = [null, items[from]];
  else items.splice(to, 0, items.splice(from, 1)[0]);
  return true;
}
export function putMaterial(slide, index, asset) {
  if (!mediaLayout(slide)) setLayout(slide, 'center');
  slide.materials ||= [];
  while (slide.materials.length < index) slide.materials.push(null);
  const first = !slide.materials.some(Boolean);
  const previous = slide.materials[index];
  slide.materials[index] = asset ? { assetId: asset.id } : null;
  if (previous && asset) {
    if (asset.type?.startsWith('image/') && previous.filter)
      slide.materials[index].filter = previous.filter;
    for (const key of [
      'radius',
      'border',
      'stroke',
      'layerX',
      'layerY',
      'layerSize',
      'rotation',
    ])
      if (previous[key] != null) slide.materials[index][key] = previous[key];
  }
  if (first && asset?.duration && slide.duration == null)
    slide.duration = Math.min(12, Math.max(3, Math.ceil(asset.duration)));
}
export function validateLayout(slide, assets) {
  validateText(slide);
  validatePoster(slide);
  validateOptions(slide.layoutOptions);
  validatePaper(slide.backdrop, assets);
  for (const key of ['brand', 'runningTitle', 'tagline', 'folio']) {
    if (
      slide[key] !== undefined &&
      (typeof slide[key] !== 'string' || slide[key].length > 20000)
    )
      throw Error('Invalid template label.');
  }
  const positions = slide.textPositions;
  if (
    positions !== undefined &&
    (!positions ||
      typeof positions !== 'object' ||
      Array.isArray(positions) ||
      Object.entries(positions).some(
        ([field, xy]) =>
          (field !== 'credits' && !Object.hasOwn(templateFields, field)) ||
          !Array.isArray(xy) ||
          xy.length !== 2 ||
          xy.some((n) => !Number.isFinite(n) || Math.abs(n) > 1350),
      ))
  )
    throw Error('Invalid text position.');
  if (
    (slide.motionText !== undefined &&
      (typeof slide.motionText !== 'string' ||
        slide.motionText.length > 120)) ||
    (slide.typeface !== undefined &&
      !['sans', 'serif'].includes(slide.typeface)) ||
    (slide.ink !== undefined && !/^#[0-9a-f]{6}$/i.test(slide.ink)) ||
    ['fullHeight', 'verticalGallery'].some(
      (k) => slide[k] !== undefined && typeof slide[k] !== 'boolean',
    ) ||
    (slide.passes !== undefined && ![1, 2, 3].includes(slide.passes)) ||
    (slide.overlayWidth !== undefined &&
      (!Number.isInteger(slide.overlayWidth) ||
        slide.overlayWidth < 360 ||
        slide.overlayWidth > 1080)) ||
    (slide.overlayY !== undefined &&
      (!Number.isFinite(slide.overlayY) ||
        slide.overlayY < 0 ||
        slide.overlayY > 1)) ||
    (slide.cuts !== undefined && typeof slide.cuts !== 'boolean') ||
    (slide.rate !== undefined && ![2, 3, 4, 6, 8, 12].includes(slide.rate)) ||
    (slide.layout !== undefined && !Object.hasOwn(layouts, slide.layout)) ||
    (slide.motion !== undefined && !Object.hasOwn(motions, slide.motion)) ||
    (slide.stillMotion !== undefined &&
      (typeof slide.stillMotion !== 'string' ||
        slide.stillMotion === 'freeze' ||
        !Object.hasOwn(motions, slide.stillMotion))) ||
    !Number.isInteger(durationOf(slide)) ||
    durationOf(slide) < 3 ||
    durationOf(slide) > 30 ||
    (slide.speed !== undefined &&
      (!Number.isFinite(slide.speed) ||
        slide.speed < 0.25 ||
        slide.speed > 4)) ||
    (slide.transition !== undefined &&
      (!Number.isFinite(slide.transition) ||
        slide.transition < 0.2 ||
        slide.transition > 3)) ||
    (slide.gap !== undefined &&
      (!Number.isInteger(slide.gap) || slide.gap < 0 || slide.gap > 80))
  )
    throw new Error('Invalid slide layout or animation.');
  const items = slide.materials ?? [];
  if (!Array.isArray(items) || items.length > 20)
    throw new Error('Use at most 20 materials per slide.');
  for (const item of items) {
    if (item === null) continue;
    if (item.website) {
      const address = new URL(item.website.url);
      if (address.protocol !== 'https:' || address.username || address.password)
        throw new Error('Invalid website address.');
    }
    if (
      (item.filter !== undefined &&
        (typeof item.filter !== 'string' ||
          !Object.hasOwn(photoFilters, item.filter))) ||
      (item.frameLabel !== undefined &&
        (typeof item.frameLabel !== 'string' ||
          item.frameLabel.length > 120)) ||
      !validTypeMotion(item.labelMotion) ||
      !validTextFit(item.labelFit) ||
      (item.label !== undefined &&
        (typeof item.label !== 'string' || item.label.length > 120)) ||
      !assets.some((a) => a.id === item.assetId) ||
      ['hero', 'browserFrame', 'dockBottom', 'solo'].some(
        (k) => item[k] !== undefined && typeof item[k] !== 'boolean',
      ) ||
      (item.extend !== undefined && typeof item.extend !== 'boolean') ||
      (item.hold !== undefined &&
        (!Number.isInteger(item.hold) || item.hold < 1 || item.hold > 8)) ||
      (item.trim !== undefined &&
        (!Number.isFinite(item.trim) || item.trim < 0 || item.trim > 0.5)) ||
      (item.stroke !== undefined && !/^#[0-9a-f]{6}$/i.test(item.stroke)) ||
      [
        ['radius', 0, 50],
        ['border', 0, 50],
        ['layerX', -100, 100],
        ['layerY', -100, 100],
        ['layerSize', 5, 160],
        ['rotation', -180, 180],
      ].some(
        ([key, min, max]) =>
          item[key] !== undefined &&
          (!Number.isInteger(item[key]) || item[key] < min || item[key] > max),
      ) ||
      (item.matte !== undefined && !/^#[a-f0-9]{6}$/i.test(item.matte)) ||
      !Number.isFinite(item.zoom ?? 1) ||
      (item.zoom ?? 1) < 1 ||
      (item.zoom ?? 1) > 2 ||
      (item.fit !== undefined && !['cover', 'contain'].includes(item.fit)) ||
      ![item.x ?? 0.5, item.y ?? 0.5].every(
        (n) => Number.isFinite(n) && n >= 0 && n <= 1,
      )
    )
      throw new Error('Invalid slide material.');
  }
}

// Store the playhead on the source timeline. Stopping a moving slide must
// preserve the exact curve used for its photo positions and text.
export function changeMotion(slide, mode, time = 0) {
  if (slide.motion === mode) return;
  if (mode === 'freeze') {
    slide.poster = playbackTime(slide, frameAt(slide, time));
    slide.stillMotion = slide.motion || 'smooth';
  } else delete slide.stillMotion;
  slide.motion = mode;
}
function sourceCurve(slide) {
  return slide.motion === 'freeze' && slide.stillMotion
    ? { ...slide, motion: slide.stillMotion }
    : slide;
}

export function frameAt(slide, t) {
  if (slide.motion === 'freeze') return slide.poster || 0;
  if (slide.motion !== 'steps') return t;
  const rate = slide.rate || 4;
  return Math.min(durationOf(slide) - 1 / rate, Math.floor(t * rate) / rate);
}

export function cycleStart(slide) {
  if (layouts[slide.layout]?.cycle) return 0;
  if (slide.layout === 'grid' && slide.cuts) return 3;
  if (slide.layout === 'overlay' || (slide.layout === 'rows' && slide.cuts))
    return 1;
  return -1;
}

// The preview, scrubber, source videos and encoder share one timeline.
export function beatsOf(slide) {
  const first = cycleStart(slide);
  if (first < 0) return [];
  const items = slide.materials || [];
  const indices = items.flatMap((item, i) => (item && i >= first ? [i] : []));
  if (optionsOf(slide).order) indices.reverse();
  if (slide.layout === 'reverse')
    indices.push(...indices.slice(1, -1).reverse());
  if (indices.length > 1 && slide.passes > 1) {
    const cycle = indices.slice();
    for (let pass = 1; pass < slide.passes; pass++) indices.push(...cycle);
  }
  const constant = slide.motion === 'linear' && isCarousel(slide);
  const weights = indices.map((i) =>
    constant ? 1 : (items[i].hold || 1) * (items[i].hero ? 2 : 1),
  );
  const total = weights.reduce((sum, v) => sum + v, 0);
  let offset = 0;
  return indices.map((i, n) => {
    const start = offset;
    offset += weights[n];
    return { i, start: start / total, end: offset / total };
  });
}

export function materialTime(slide, index) {
  const beat = beatsOf(slide).find((b) => b.i === index);
  if (!beat) return null;
  const { start, end } = beat;
  const position = isCarousel(slide)
    ? slide.motion === 'linear' || slide.layout === 'strip'
      ? 0
      : 0.15
    : 0.5;
  return Math.min(
    durationOf(slide),
    (durationOf(slide) * (start + (end - start) * position)) /
      (slide.speed || 1),
  );
}

export function videoTime(slide, index, seconds, duration) {
  slide = sourceCurve(slide);
  const beats = slide.layout === 'shuffle' ? [] : beatsOf(slide);
  const windows = beats.filter((b) => b.i === index);
  if (!windows.length)
    return ['smooth', 'linear', 'glide', 'steps', 'freeze'].includes(
      slide.motion,
    )
      ? (seconds / durationOf(slide)) * duration
      : seconds % duration;
  const t = seconds / durationOf(slide);
  if (
    t >= windows.at(-1).end &&
    [
      'strip',
      'gallery',
      'reel',
      'deck',
      'arc',
      'vertical',
      'carousel',
    ].includes(slide.layout)
  )
    return 0;
  const beat = windows.find((b) => t < b.end) || windows.at(-1);
  const progress = Math.min(
    1,
    Math.max(0, (t - beat.start) / (beat.end - beat.start)),
  );
  // Continue a long clip where its previous appearance left off.
  if (slide.passes > 1 && windows.length === slide.passes)
    return ((windows.indexOf(beat) + progress) / windows.length) * duration;
  return progress * duration;
}

function ease(x) {
  const p = Math.min(1, Math.max(0, x));
  // Zero velocity and acceleration at both ends of a glide.
  return p * p * p * (p * (6 * p - 15) + 10);
}

export function placements(slide, t, canvas = formats.feed) {
  slide = sourceCurve(slide);
  const o = optionsOf(slide);
  const shots = compose(slide, t, o, canvas);
  if (
    !o.direction ||
    ['iris', 'slices', 'shutters', 'gallery', 'reel', 'pan'].includes(
      slide.layout,
    )
  )
    return shots;
  const flipY =
    [
      'vertical',
      'drum',
      'helix',
      'chapter',
      'weave',
      'counter',
      'scrolls',
    ].includes(slide.layout) ||
    (slide.layout === 'domino' && o.axis);
  return reversePath(shots, flipY);
}
function compose(slide, t, o, canvas) {
  const size = (o.size ?? 100) / 100,
    spread = (o.spread ?? 100) / 100;
  if (slide.layout === 'layers')
    return framesOf(slide)
      .map((frame, i) => ({
        i,
        frame,
        angle: ((slide.materials?.[i]?.rotation || 0) * Math.PI) / 180,
      }))
      .reverse();
  const beats = beatsOf(slide);
  if (!beats.length) return framesOf(slide).map((frame, i) => ({ i, frame }));
  const n = beats.length;
  const k = beats.findIndex((b) => t < b.end);
  const current = k < 0 ? n - 1 : k;
  const { i, start, end } = beats[current];
  const phase =
    slide.cutPose != null
      ? slide.cutPose / 100
      : Math.min(1, Math.max(0, (t - start) / (end - start)));
  const at = (offset) => beats[(((current + offset) % n) + n) % n].i;
  const beatSeconds = (end - start) * durationOf(slide);
  const hero = slide.materials[i].hero;
  const linear = slide.motion === 'linear';
  const glide = slide.motion === 'glide';
  // Glide slows down but never comes to a full stop.
  const travel = linear
    ? phase
    : glide
      ? phase - Math.sin(phase * Math.PI * 2) * 0.105
      : ease(phase);
  if (slide.layout === 'overlay') {
    if (slide.materials[i].solo) return [{ i, frame: page }];
    const front = framesOf(slide)[0];
    if (slide.materials[i].dockBottom)
      front[1] = (1350 - front[3]) * (1 - (slide.overlayY ?? 0.07));
    return [
      { i, frame: page },
      { i: 0, frame: front },
    ];
  }
  if (slide.layout === 'grid' && slide.cuts)
    return gridFrames('grid', o).map((frame, cell) => ({
      frame,
      i: cell === 3 ? i : cell,
    }));
  if (slide.layout === 'rows')
    return [
      { i: 0, frame: gridFrames('rows', o)[0] },
      { i, frame: gridFrames('rows', o)[1] },
    ];
  if (slide.layout === 'pan')
    return [
      {
        i,
        frame: page,
        pan: (o.direction ? o.direction === 2 : current % 2)
          ? 1 - travel
          : travel,
      },
    ];
  if (slide.layout === 'shuffle') {
    if (o.variation) {
      // Keep one diagonal in place while the other pair cuts to the next spread.
      return gridFrames('grid', o).map((frame, j) => {
        const pair = j === 0 || j === 3 ? 0 : 1;
        const next = (current + pair) % 2;
        return { frame, i: at(next + (j >= 2 ? 2 : 0)) };
      });
    }
    // Replace one quadrant on each cut, cycling small collections together.
    return gridFrames('grid', o).map((frame, j) => {
      const offset =
        n <= 4 ? j : j + 4 * Math.floor((current + 3 - j) / 4) - current;
      return { i: at(offset), frame };
    });
  }
  if (Object.hasOwn(editions, slide.layout)) {
    const part = Math.min(0.78, (slide.transition ?? 1.16) / beatSeconds);
    const push = linear || glide ? travel : ease(1 - (1 - phase) / part);
    const list = Object.hasOwn(studies, slide.layout)
      ? composeStudy(slide.layout, at, current, n, travel, push, o, canvas)
      : composeEdition(slide.layout, at, n, current, travel, push, o, canvas);
    list[0].typeBeat = {
      i,
      p: slide.layout === 'broadside' ? travel : push,
      k: current,
      n,
    };
    return list;
  }
  if (n === 1 && withType(slide.layout)) {
    const list = arrange(slide.layout, at, n, travel, o);
    list[0].typeBeat = { i, p: travel, k: 0, n };
    return list;
  }
  if (slide.layout === 'sequence' || slide.layout === 'reverse')
    return [{ i, frame: scaledFrame(page, o) }];
  if (
    n === 1 &&
    !Object.keys(o).some((k) => !k.startsWith('title') && k !== 'showTitle')
  )
    return [{ i, frame: page }];
  if (slide.layout === 'strip') {
    const step = 840 * size + (o.gap || 0);
    return [-3, -2, -1, 0, 1, 2, 3, 4].map((d) => ({
      i: at(d),
      frame: [
        540 + (d - travel) * step - 420 * size,
        675 - 525 * size + 13.5 * (o.offsetY || 0),
        840 * size,
        1050 * size,
      ],
    }));
  }
  const vertical = slide.layout === 'vertical';
  const gallery = slide.layout === 'gallery' || slide.layout === 'reel';
  const part = gallery
    ? Math.min(hero ? 0.42 : 0.86, (slide.transition ?? 1.32) / beatSeconds)
    : Math.min(0.76, (slide.transition ?? 1.21) / beatSeconds);
  const push = linear || glide ? travel : ease(1 - (1 - phase) / part);
  if (Object.hasOwn(motionNames, slide.layout)) {
    const p = slide.layout === 'chapter' ? travel : push;
    const list = arrange(slide.layout, at, n, p, o);
    if (withType(slide.layout)) list[0].typeBeat = { i, p, k: current, n };
    return list;
  }
  const print = printMotion(slide.layout, at, push, o);
  if (print) return print;
  if (slide.layout === 'arc') {
    // Keep a constant gap along a shallow circular track.
    return [-2, -1, 0, 1, 2, 3].map((d) => {
      const rad = o.angle == null ? 0.345 : (o.angle * Math.PI) / 180;
      const angle = (d - push) * rad * spread,
        r = rad ? (2020 * 0.345) / rad : 0;
      const x = 540 + (rad ? r * Math.sin(angle) : (d - push) * spread * 696.9),
        y = 648 + 13.5 * (o.offsetY || 0) + r * (1 - Math.cos(angle));
      return {
        i: at(d),
        frame: [x - 329 * size, y - 411.25 * size, 658 * size, 822.5 * size],
        angle,
      };
    });
  }
  if (slide.layout === 'deck') {
    // Reveal the next print under the outgoing one. Far cards enter behind it.
    return [3, 2, 1, 0]
      .filter((d) => d < Math.min(n + 1, 4))
      .map((d) => {
        const depth = Math.min(Math.min(2, n - 1), Math.max(0, d - push));
        const width = (750 - 66 * depth) * size,
          height = width * 1.25;
        const x =
          495 +
          55 * depth * spread -
          (d === 0 ? Math.max(1090, 560 + 528 * size) * push : 0);
        const y = 731 - 72 * depth * spread + (d === 0 ? 64 * push : 0);
        return {
          i: at(d),
          frame: [x - width / 2, y - height / 2, width, height],
          angle:
            depth * (o.angle == null ? 0.068 : (o.angle * Math.PI) / 180) -
            (d === 0 ? 0.17 * push : 0),
          edge: o.border ?? 8,
        };
      });
  }
  if (gallery) {
    const lift =
      hero && !linear && !glide
        ? ease(phase / 0.24) * ease((1 - part - phase) / 0.24)
        : 0;
    const shots = (o.spread < 100 ? [-2, -1, 0, 1, 2, 3] : [-1, 0, 1, 2]).map(
      (d) => ({
        i: at(d),
        frame: page,
        opt: o,
        offset: (d - push) * (o.direction ? -1 : 1),
        vertical: slide.layout === 'reel' || !!slide.verticalGallery,
        landscape: slide.layout === 'reel',
        scale: 1 + (slide.layout === 'reel' ? 0.12 : 0.55) * lift,
      }),
    );
    return shots.sort((a, b) => Math.abs(b.offset) - Math.abs(a.offset));
  }
  if (size !== 1 || o.gap || o.offsetX || o.offsetY) {
    const step = (vertical ? 1350 : 1080) * size + (o.gap || 0);
    return [-1, 0, 1, 2].map((d) => {
      const frame = scaledFrame(page, o);
      frame[vertical ? 1 : 0] += Math.round((d - push) * step);
      return { i: at(d), frame };
    });
  }
  if (!push) return [{ i, frame: page }];
  return [0, 1].map((d) => ({
    i: at(d),
    frame: [
      vertical ? 0 : Math.round((d - push) * 1080),
      vertical ? Math.round((d - push) * 1350) : 0,
      1080,
      1350,
    ],
  }));
}

export function drawLayout(
  ctx,
  slide,
  sources,
  background,
  seconds,
  paperSource,
  size = formats.feed,
  elapsed = seconds,
) {
  const frozen = slide.motion === 'freeze';
  slide = sourceCurve(slide);
  const t = Math.min(1, Math.max(0, seconds / durationOf(slide)));
  slide = posterFrame(
    slide,
    t,
    frozen || elapsed == null ? null : elapsed / durationOf(slide),
  );
  drawPaper(ctx, slide.backdrop, background, t, paperSource, size);
  if (!mediaLayout(slide)) return [];
  if (textOnly(slide))
    return [
      ...drawKinetic(ctx, slide, background, t, size),
      ...drawLayers(ctx, slide, background, size),
    ];
  const shots = placements(slide, t, size);
  const gallery = shots[0]?.offset !== undefined || shots[0]?.quad;
  const typeBeat = shots[0]?.typeBeat || {
    i: gallery ? 0 : shots[0]?.i || 0,
    p: t,
    k: 0,
    n: 1,
  };
  const caption = slide.materials?.[typeBeat.i];
  const mode = typeMotionOf(slide, 'caption', typeBeat.i);
  if (
    mode &&
    slide.typeElapsed != null &&
    caption?.label &&
    slide.layout !== 'chapter'
  ) {
    const beats = beatsOf(slide);
    const j = beats.findIndex((b) => b.start <= t && t < b.end);
    if (j >= 0 && beats.length > 1) {
      const b = beats[j],
        next = beats[(j + 1) % beats.length];
      const nextStart =
        elapsed + ((b.end - t) * durationOf(slide)) / (slide.speed || 1);
      const following = slide.materials[next.i];
      if (caption.labelMotion) {
        const span = b.end - b.start;
        const phase = (t - b.start) / span;
        const adjacent =
          phase < 0.5
            ? slide.materials[beats[(j + beats.length - 1) % beats.length].i]
            : following;
        // Adjacent photos with identical copy share a single reading hold.
        const repeated =
          adjacent?.label?.trim() === caption.label.trim() &&
          (phase < 0.5
            ? elapsed >
              (phase * span * durationOf(slide)) / (slide.speed || 1) + 0.001
            : nextStart < durationOf(slide) - 0.001);
        typeBeat.captionReveal = repeated
          ? 1
          : revealFor(
              slide,
              mode,
              phase,
              (span * durationOf(slide)) / (slide.speed || 1),
            );
      } else if (
        !following?.labelMotion &&
        nextStart < durationOf(slide) - 0.001
      ) {
        // Keep the original exchange for captions saved together.
        typeBeat.nextLabel = slide.materials[next.i]?.label?.trim();
        typeBeat.progress = captionProgress(t, b, durationOf(slide));
      }
    }
  }
  const chapter = slide.layout === 'chapter' || slide.layout === 'broadside';
  const boxes = chapter ? drawType(ctx, slide, background, typeBeat, size) : [];
  const inset = marginOf(slide);
  if (inset) {
    ctx.save();
    const { sx, sy } = axes(size);
    ctx.translate(inset * sx, inset * 1.25 * sy);
    const scale = 1 - inset / 540;
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0, 0, size.width, size.height);
    ctx.clip();
  }
  if (gallery) {
    for (const s of shots)
      s.crop = JSON.stringify([
        slide.materials[s.i],
        slide.gap,
        slide.layout,
        size.width,
        size.height,
      ]);
    drawGallery(
      ctx,
      shots,
      sources,
      (target, p) => drawMaterial(target, slide, sources, p),
      size,
    );
  } else
    for (const p of shots)
      drawMaterial(ctx, slide, sources, fitShot(p, slide.layout, size));
  if (inset) ctx.restore();
  if (!chapter && (withType(slide.layout) || hasTitle(slide)))
    boxes.push(...drawType(ctx, slide, background, typeBeat, size));
  return boxes.concat(drawLayers(ctx, slide, background, size));
}

// Draw a compact, opaque browser toolbar around the original capture.
// Fit the entire viewport in its frame, including when the site is portrait.
export function browserBounds(frame, ratio) {
  const [x, y, w, h] = frame;
  const bar = Math.min(55, w * 0.065, h * 0.14);
  const width = Math.min(w, (h - bar) * ratio),
    height = width / ratio;
  const left = x + (w - width) / 2,
    top = y + (h - height - bar) / 2;
  return { left, top, width, height, bar };
}
function browserWindow(ctx, frame, ratio, hostname) {
  const { left, top, width, height, bar } = browserBounds(frame, ratio);
  ctx.fillStyle = '#e9e9e8';
  ctx.beginPath();
  ctx.roundRect(left, top, width, bar + height, bar * 0.24);
  ctx.fill();
  ctx.save();
  ctx.translate(left, top);
  const unit = Math.min(bar, width / 9);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['#fa625a', '#f8bb40', '#37bc53'][i];
    ctx.beginPath();
    ctx.arc((0.44 + 0.39 * i) * unit, bar / 2, unit * 0.124, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(
    width * 0.207,
    bar * 0.18,
    width * 0.586,
    bar * 0.64,
    bar * 0.16,
  );
  ctx.fill();
  ctx.fillStyle = '#242424';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font =
    '500 ' + Math.min(bar * 0.38, width * 0.035) + 'px system-ui,sans-serif';
  ctx.fillText(hostname, width / 2, bar * 0.514, width * 0.54);
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(left, top, width, height + bar, bar * 0.24);
  ctx.clip();
  return [left, top + bar, width, height];
}

// Keep the actual print outline shared with pointer selection.
export function printBounds(item, fit, x, y, w, h, dx, dy, dw, dh) {
  const tight = fit === 'contain' && !item.matte && !item.extend;
  const l = tight ? Math.max(x, dx) : x,
    t = tight ? Math.max(y, dy) : y;
  const rw = tight ? Math.min(x + w, dx + dw) - l : w,
    rh = tight ? Math.min(y + h, dy + dh) - t : h;
  const radius = (Math.min(rw, rh) * (item.radius || 0)) / 100;
  return [l, t, rw, rh, radius];
}
function drawMaterial(
  ctx,
  slide,
  sources,
  { i, frame, pan, angle, edge, mask, circle, polygon },
) {
  const source = filteredPhoto(sources[i], slide.materials?.[i]?.filter);
  if (!source) return;
  const [left, top, width, height] = frame;
  const o = optionsOf(slide);
  if (width <= (slide.gap || 0) || height <= (slide.gap || 0)) return;
  const item = slide.materials[i],
    pad = (slide.gap || 0) / 2;
  let x = left + pad,
    y = top + pad,
    w = width - 2 * pad,
    h = height - 2 * pad;
  const sw = source.videoWidth || source.naturalWidth || source.width;
  const sh =
    (source.videoHeight || source.naturalHeight || source.height) *
    (1 - (item.trim || 0));
  ctx.save();
  if (polygon) {
    ctx.beginPath();
    for (const pt of polygon) ctx.lineTo(...pt);
    ctx.closePath();
    ctx.clip();
  }
  if (circle) {
    ctx.beginPath();
    ctx.arc(...circle, 0, 2 * Math.PI);
    ctx.clip();
  }
  if (mask) {
    ctx.beginPath();
    ctx.rect(...mask);
    ctx.clip();
  }
  if (angle) {
    ctx.translate(left + width / 2, top + height / 2);
    ctx.rotate(angle);
    ctx.translate(-left - width / 2, -top - height / 2);
  }
  if (edge && !item.border) {
    ctx.fillStyle = '#fbfaf7';
    ctx.beginPath();
    ctx.roundRect(
      x - edge,
      y - edge,
      w + 2 * edge,
      h + 2 * edge,
      item.radius ? (Math.min(w, h) * item.radius) / 100 + edge : 0,
    );
    ctx.fill();
  }
  if (item.browserFrame && item.website?.url) {
    [x, y, w, h] = browserWindow(
      ctx,
      [x, y, w, h],
      sw / sh,
      item.frameLabel ?? new URL(item.website.url).hostname,
    );
  }
  const fit = renderFit(slide, i, w, h, sw, sh);
  let scale = photoScale(slide, i, w, h, sw, sh, fit);
  let fx = item.x ?? 0.5,
    fy = item.y ?? 0.5;
  if (pan !== undefined && fit === 'cover' && !item.browserFrame)
    scale = Math.max(scale, ((o.zoom ?? 110) / 100) * Math.max(w / sw, h / sh));
  const dw = sw * scale,
    dh = sh * scale;
  if (pan !== undefined && !item.browserFrame) {
    // Move within the source, keeping the focal point and the frame covered.
    const move = (f) => {
      const start = Math.max(0, f - (o.travel ?? 18) / 100);
      const end = Math.min(1, f + (o.travel ?? 18) / 100);
      return start + (end - start) * pan;
    };
    if (o.axis === 1 || (!o.axis && Math.abs(dw - w) >= Math.abs(dh - h)))
      fx = move(fx);
    else fy = move(fy);
  }

  const dx = x + (w - dw) * fx,
    dy = y + (h - dh) * fy;
  const [l, t, rw, rh, radius] = printBounds(
    item,
    fit,
    x,
    y,
    w,
    h,
    dx,
    dy,
    dw,
    dh,
  );
  const border = Math.min(
    (item.border || 0) * Math.min(w / 1080, h / 1350),
    rw * 0.25,
    rh * 0.25,
  );
  ctx.beginPath();
  if (radius) ctx.roundRect(l, t, rw, rh, radius);
  else ctx.rect(l, t, rw, rh);
  ctx.clip();
  if (item.matte) {
    ctx.fillStyle = item.matte;
    ctx.fillRect(x, y, w, h);
  }
  if (item.extend && fit === 'contain') {
    // Continue the edges of a plain studio backdrop past a landscape crop.
    if (dh < h) {
      ctx.drawImage(source, 0, 0, sw, 1, dx, y, dw, dy - y + 1);
      ctx.drawImage(
        source,
        0,
        sh - 1,
        sw,
        1,
        dx,
        dy + dh - 1,
        dw,
        y + h - dy - dh + 1,
      );
    }
    if (dw < w) {
      ctx.drawImage(source, 0, 0, 1, sh, x, dy, dx - x + 1, dh);
      ctx.drawImage(
        source,
        sw - 1,
        0,
        1,
        sh,
        dx + dw - 1,
        dy,
        x + w - dx - dw + 1,
        dh,
      );
    }
  }
  ctx.drawImage(source, 0, 0, sw, sh, dx, dy, dw, dh);
  if (border) {
    ctx.strokeStyle = item.stroke || '#ffffff';
    ctx.lineWidth = border * 2;
    ctx.stroke();
  }
  ctx.restore();
}
