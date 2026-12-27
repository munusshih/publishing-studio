// Only overrides are saved, keyed by layout. Older slides keep their exact geometry.
const range = (label, value, min, max, unit = '%') => ({
  label,
  value,
  min,
  max,
  unit,
});
const choice = (label, choices, value = 0) => ({
  label,
  choices,
  value,
  min: 0,
  max: choices.length - 1,
});
const size = range('Image size', 100, 50, 140);
const spread = range('Spacing', 100, 60, 155);
const angle = (value, max = 75) => range('Angle', value, 0, max, '°');
const horizontal = choice('Direction', ['Left', 'Right']);
const vertical = choice('Direction', ['Up', 'Down']);
const turn = choice('Rotation', ['Clockwise', 'Counterclockwise']);
const order = choice('Order', ['Forward', 'Reverse']);
const slices = range('Strips', 8, 2, 16, '');
const offsetY = range('Vertical offset', 0, -45, 45);
const offsetX = range('Horizontal offset', 0, -45, 45);
const frame = { size: range('Image size', 100, 40, 100), offsetX, offsetY };
const split = range('Left width', 50, 15, 85);
const row = range('Top height', 50, 15, 85);
const gallery = {
  angle: angle(30, 72),
  spread,
  size,
  depth: range('Depth', 23, 0, 85),
};
const delay = range('Stagger', 32, 0, 80);
const axis = choice('Axis', ['Horizontal', 'Vertical']);
const gap = range('Gutter', 0, 0, 140, 'px');
const count = choice('Counter', ['Show', 'Hide']);
const margin = range('Margin', 44, 0, 134, 'px');
const gutter = range('Gutter', 16, 0, 60, 'px');
export const controlsFor = {
  headline: { margin, order },
  interleaf: { margin, order },
  programme: { size, gap: gutter, order },
  footnote: { margin, gap: gutter, order },
  placard: { size, order },
  sundial: {
    size,
    radius: range('Radius', 100, 60, 160),
    angle: angle(18, 90),
    direction: turn,
  },
  eight: {
    size,
    radius: range('Radius', 100, 50, 145),
    angle: angle(18, 72),
    direction: turn,
  },
  pendulum: {
    size,
    radius: range('Radius', 100, 62, 140),
    angle: angle(18, 56),
    direction: horizontal,
  },
  rail: { size, gap: gutter, direction: horizontal },
  perimeter: { size, direction: turn },
  diagonal: { angle: angle(18, 48), direction: horizontal },
  corner: {
    split: range('First move', 50, 15, 85),
    direction: choice('Corner', ['Right', 'Left']),
  },
  punch: { zoom: range('Zoom step', 35, 5, 75), order },
  elbow: { gap: gutter, direction: horizontal },
  bookmark: { size, margin, direction: choice('Anchor', ['Left', 'Right']) },
  cross: { size, gap: gutter, direction: horizontal },
  salon: { size, gap: gutter, direction: horizontal },
  quilt: { gap: gutter, order },
  horizon: { gap: gutter, order },
  atlas: { size, gap: gutter, direction: horizontal },
  cadence: { margin, gap: gutter, order },
  layers: { size: range('Group scale', 100, 40, 130), offsetX, offsetY },
  folio: { margin, order },
  catalogue: { margin, order },
  specimen: { margin, order },
  byline: { margin, gap: gutter, order },
  proof: { margin, gap: gutter, order },
  broadside: { gap: gutter, order },
  gate: { split, order },
  passage: { direction: horizontal },
  mount: { angle: angle(16, 44), order },
  offset: { angle: angle(16, 40), size, direction: horizontal },
  accordion: {
    split: range('Main width', 60, 42, 78),
    gap: gutter,
    direction: horizontal,
  },
  counter: { gap: gutter, direction: vertical },
  splice: { gap: gutter, direction: horizontal },
  stepshelf: { size, gap: gutter, direction: horizontal },
  scrolls: { gap: gutter, direction: vertical },
  ribbon: {
    angle: range('Incline', 16, -55, 55, '°'),
    size,
    gap: gutter,
    direction: horizontal,
  },
  mobile: { size, radius: range('Radius', 100, 42, 155), direction: turn },
  tunnel: { size, angle: angle(16, 76), order },
  dossier: { size, angle: angle(16, 49), direction: horizontal },
  scatter: { size, angle: angle(16, 58), order },
  lightbox: { gap: gutter, order },

  wordRoll: {
    visible: choice('Visible rows', ['Full canvas', 'One', 'Three']),
    spacing: range('Row height', 28, 14, 52),
    direction: vertical,
  },
  splitType: {
    slices: range('Slices', 5, 2, 12, ''),
    direction: horizontal,
    delay,
  },
  typeLoop: { rows: range('Rows', 5, 1, 10, ''), direction: horizontal },
  full: frame,
  center: { ...frame, size },
  inset: {
    size: range('Inset size', 100, 25, 115),
    offsetX,
    offsetY,
    shape: choice('Shape', ['Square', 'Portrait', 'Landscape']),
  },
  overlay: { offsetX, order },
  sequence: { ...frame, order },
  reverse: { ...frame, order },
  pan: {
    travel: range('Travel', 18, 1, 50),
    zoom: range('Minimum zoom', 110, 100, 180),
    axis: choice('Axis', ['Auto', 'Horizontal', 'Vertical']),
    direction: choice('Movement', ['Alternate', 'Forward', 'Reverse']),
  },
  carousel: { direction: horizontal, size: frame.size, gap, offsetY },
  vertical: { direction: vertical, size: frame.size, gap, offsetX },
  gallery: { ...gallery, direction: horizontal },
  reel: { ...gallery, direction: vertical },
  strip: { direction: horizontal, size, gap, offsetY },
  arc: { direction: horizontal, angle: angle(20, 44), spread, size, offsetY },
  deck: {
    direction: horizontal,
    angle: angle(4, 23),
    spread,
    size,
    border: range('White edge', 8, 0, 36, 'px'),
  },
  fan: {
    direction: choice('Rotation', ['Counterclockwise', 'Clockwise']),
    angle: angle(35, 56),
    size,
    radius: range('Radius', 100, 65, 140),
  },
  helix: {
    direction: vertical,
    angle: angle(25, 55),
    spread,
    size,
    swing: range('Swing', 100, 0, 180),
  },
  echo: {
    direction: horizontal,
    copies: range('Copies', 8, 2, 16, ''),
    delay: { ...delay, value: 23 },
    size,
  },
  shutters: {
    direction: vertical,
    slices: { ...slices, value: 3 },
    delay: { ...delay, value: 18 },
    axis,
  },
  shuffle: { split, row, order },
  orbit: {
    direction: turn,
    angle: angle(58),
    spread,
    size,
    tilt: range('Tilt', -12, -40, 40, '°'),
    depth: range('Depth', 100, 25, 145),
  },
  drum: { direction: vertical, angle: angle(49, 68), spread, size },
  domino: {
    direction: horizontal,
    axis,
    delay: { ...delay, value: 36 },
    spread: range('Spacing', 100, 78, 132),
    size,
  },
  spiral: {
    direction: choice('Rotation', ['Counterclockwise', 'Clockwise']),
    angle: angle(76, 160),
    spread,
    size,
  },
  bloom: {
    direction: turn,
    radius: range('Radius', 100, 25, 150),
    size,
    tilt: range('Tilt', 0, -90, 90, '°'),
  },
  pivot: { direction: turn, angle: angle(90, 180), spread, size },
  weave: { direction: vertical, angle: angle(13, 42), spread, size },
  iris: {
    x: range('Center X', 50, 0, 100),
    y: range('Center Y', 50, 0, 100),
    direction: choice('Reveal', ['Open', 'Close']),
  },
  slices: {
    direction: vertical,
    slices: { ...slices, value: 5 },
    delay: { ...delay, value: 29 },
    axis,
  },
  ticker: {
    direction: horizontal,
    gap: { ...gap, value: 18 },
    band: range('Band height', 250, 130, 550, 'px'),
    textDirection: choice('Text direction', ['Left', 'Right']),
    speed: range('Text repeats', 1, 1, 5, '×'),
  },
  chapter: {
    direction: vertical,
    pause: range('Text hold', 24, 5, 76),
    count,
    arrow: choice('Arrow', ['Show', 'Hide'], 1),
  },
  poster: {
    direction: horizontal,
    margin: range('Photo margin', 44, 0, 245, 'px'),
    height: range('Photo height', 876, 350, 1010, 'px'),
    count,
  },
  rows: { row },
  columns: { split },
  trio: { row, split: { ...split, value: 35 } },
  grid: { row, split },
};
// Keep saved layouts on their original path. A new selection starts on
// the second path and can switch back without changing the timing curve.
const paths = {
  placard: ['Orbit', 'Corner cuts'],
  specimen: ['Pulse', 'Slide'],
  chapter: ['Slide', 'Cut'],
  sundial: ['Spin', 'Upright'],
  pendulum: ['Swing', 'Glide'],
  perimeter: ['Pulse', 'Track'],
  spiral: ['Fly out', 'Unwind'],
  bloom: ['Overlap', 'Spaced'],
  tunnel: ['Nested', 'Push through'],
  shuffle: ['Tiles', 'Diagonal pairs'],
  horizon: ['Wave', 'Fixed rows'],
  offset: ['Swap', 'Peel'],
  accordion: ['Expand', 'Slide'],
  splice: ['Swing', 'Wipe'],
  stepshelf: ['Jump', 'Diagonal'],
  lightbox: ['Expand', 'Spotlight'],
  punch: ['Three cuts', 'Two cuts'],
  elbow: ['Cross', 'Corner wipe'],
};
for (const [id, choices] of Object.entries(paths)) {
  controlsFor[id].variation = choice('Pattern', choices);
}
export const textControls = {
  titleX: range('X', 0, -1080, 1080, 'px'),
  titleY: range('Y', 0, -1350, 1350, 'px'),
  captionX: range('X', 0, -1080, 1080, 'px'),
  captionY: range('Y', 0, -1350, 1350, 'px'),
  titleSize: range('Text size', 100, 20, 220),
  captionSize: range('Caption size', 100, 40, 220),
  count,
  total: count,
  rule: count,
  indicator: count,
  bandHidden: count,
  arrow: choice('Arrow', ['Show', 'Hide'], 1),
  ...Object.fromEntries(
    ['counter', 'total', 'rule', 'arrow'].flatMap((key) => [
      [key + 'X', range('X', 0, -1080, 1080, 'px')],
      [key + 'Y', range('Y', 0, -1350, 1350, 'px')],
    ]),
  ),
  showTitle: choice('Title', ['Hide', 'Show']),
};
// These belong with the text editor, including reset behavior.
export const typeFields = {
  wordRoll: Object.keys(controlsFor.wordRoll),
  splitType: Object.keys(controlsFor.splitType),
  typeLoop: Object.keys(controlsFor.typeLoop),
  chapter: ['pause'],
  ticker: ['textDirection', 'speed'],
};
// Reused keys can affect different things. The same owner controls both
// where a field appears and which reset action is allowed to change it.
const movement = new Set([
  'direction',
  'order',
  'variation',
  'delay',
  'axis',
  'travel',
  'swing',
  'pause',
  'speed',
]);
const labels = new Set(['count', 'arrow', 'band']);
export function fieldGroup(layout, key) {
  if (labels.has(key) || typeFields[layout]?.includes(key)) return 'type';
  if ((layout === 'corner' || layout === 'bookmark') && key === 'direction')
    return 'arrangement';
  if (
    (layout === 'corner' && key === 'split') ||
    (layout === 'punch' && key === 'zoom')
  )
    return 'motion';
  return movement.has(key) ? 'motion' : 'arrangement';
}

export const optionsOf = (s) => s.layoutOptions?.[s.layout] ?? {};
export function setOptions(slide, patch) {
  const options = { ...optionsOf(slide), ...patch };
  for (const key of Object.keys(options))
    if (options[key] === undefined) delete options[key];
  slide.layoutOptions = { ...slide.layoutOptions, [slide.layout]: options };
  if (!Object.keys(options).length) delete slide.layoutOptions[slide.layout];
  if (!Object.keys(slide.layoutOptions).length) delete slide.layoutOptions;
}
export function validateOptions(options) {
  if (options === undefined) return;
  const record = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  if (!record(options)) throw Error('Invalid layout settings.');
  for (const [id, values] of Object.entries(options)) {
    if (!Object.hasOwn(controlsFor, id) || !record(values))
      throw Error('Invalid layout.');
    const specs = { ...controlsFor[id], ...textControls };
    for (const [key, value] of Object.entries(values)) {
      const spec = specs[key];
      if (
        !Object.hasOwn(specs, key) ||
        !Number.isInteger(value) ||
        value < spec.min ||
        value > spec.max
      )
        throw Error('Invalid layout control.');
    }
  }
}
// Reflect coordinates and corner order, never the image or the lettering.
export function reversePath(shots, vertical = false) {
  const axis = vertical ? 1 : 0;
  const extent = vertical ? 1350 : 1080;
  const flip = (box) => {
    const result = box.slice();
    result[axis] = extent - box[axis] - box[axis + 2];
    return result;
  };
  return shots.map((shot) => {
    const out = { ...shot, frame: flip(shot.frame) };
    if (shot.angle) out.angle = -shot.angle;
    if (shot.mask) out.mask = flip(shot.mask);
    if (shot.polygon) out.polygon = shot.polygon.map(([x, y]) => [1080 - x, y]);
    if (shot.quad)
      out.quad = shot.quad.map((_, j) => {
        const point = shot.quad[j ^ (vertical ? 1 : 2)].slice();
        point[axis] = extent - point[axis];
        return point;
      });
    return out;
  });
}
export function stripTransition(at, p, o, shutter) {
  const out = [],
    n = o.slices ?? (shutter ? 3 : 5);
  const lag = o.delay == null ? (shutter ? 0.18 : 0.288) : o.delay / 100;
  const vertical = !o.axis;
  const length = vertical ? 1350 : 1080,
    width = vertical ? 1080 : 1350;
  for (let j = 0; j < n; j++) {
    const t = Math.max(0, Math.min(1, (p - (lag * j) / (n - 1)) / (1 - lag)));
    const progress = shutter ? t : t * t * (3 - 2 * t);
    const start = Math.round((j * width) / n),
      step = Math.round(((j + 1) * width) / n) - start;
    const mask = vertical ? [start, 0, step, 1350] : [0, start, 1080, step];
    if (shutter) {
      const extent = Math.round(progress * length);
      const pos = o.direction ? 0 : length - extent;
      if (!j) out.push({ i: at(0), frame: [0, 0, 1080, 1350] });
      if (extent)
        out.push({
          i: at(1),
          frame: [0, 0, 1080, 1350],
          mask: vertical
            ? [start, pos, step, extent]
            : [pos, start, extent, step],
        });
      continue;
    }
    const sign = (!shutter && j % 2 ? -1 : 1) * (o.direction ? -1 : 1);
    for (const d of [0, 1]) {
      if ((d && !t) || (!d && t === 1)) continue;
      const delta = Math.round((d - progress) * length * sign);
      out.push({
        i: at(d),
        frame: [vertical ? 0 : delta, vertical ? delta : 0, 1080, 1350],
        mask,
      });
    }
  }
  return out;
}
