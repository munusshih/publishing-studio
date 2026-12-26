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
export const controlsFor = {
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
  shutters: { direction: vertical, slices, delay, axis },
  shuffle: { split, row, order },
  orbit: {
    direction: turn,
    angle: angle(58),
    spread,
    size,
    tilt: range('Tilt', -12, -40, 40, '°'),
    depth: range('Depth', 100, 25, 145),
  },
  drum: { direction: vertical, angle: angle(53, 68), spread, size },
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
    speed: range('Text repeats', 1, 1, 5, '×'),
  },
  chapter: {
    direction: vertical,
    pause: range('Text hold', 24, 5, 76),
    count,
    arrow: choice('Arrow', ['Show', 'Hide']),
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
export const textControls = {
  titleX: range('X', 0, -1080, 1080, 'px'),
  titleY: range('Y', 0, -1350, 1350, 'px'),
  captionX: range('X', 0, -1080, 1080, 'px'),
  captionY: range('Y', 0, -1350, 1350, 'px'),
  titleSize: range('Text size', 100, 20, 220),
  captionSize: range('Caption size', 100, 40, 220),
  showTitle: choice('Title', ['Hide', 'Show']),
};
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
    n = o.slices ?? (shutter ? 8 : 5);
  const lag = o.delay == null ? (shutter ? 0.322 : 0.288) : o.delay / 100;
  const vertical = !o.axis;
  const length = vertical ? 1350 : 1080,
    width = vertical ? 1080 : 1350;
  for (let j = 0; j < n; j++) {
    const t = Math.max(0, Math.min(1, (p - (lag * j) / (n - 1)) / (1 - lag)));
    const progress = shutter ? t : t * t * (3 - 2 * t);
    const start = Math.round((j * width) / n),
      step = Math.round(((j + 1) * width) / n) - start;
    const mask = vertical ? [start, 0, step, 1350] : [0, start, 1080, step];
    const sign = (j % 2 ? -1 : 1) * (o.direction ? -1 : 1);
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
