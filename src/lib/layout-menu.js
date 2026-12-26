import { layouts, beatsOf, durationOf } from './layouts.js';

import { editions } from './editions.js';
// Each renderer keeps its own ID and settings. Only the picker groups them.
const families = [
  ['Frame', { full: 'Full', center: 'Center' }],
  [
    'Layers',
    { layers: 'Free layers', overlay: 'First on top', inset: 'Second on top' },
  ],
  [
    'Grid',
    {
      columns: 'Split',
      rows: 'Stack',
      trio: 'Trio',
      grid: 'Four',
      shuffle: 'Moving grid',
    },
  ],
  [
    'Photo edit',
    {
      sequence: 'Cuts',
      cadence: 'Photo edit',
      reverse: 'Ping-pong',
      pan: 'Pan',
    },
  ],
  [
    'Carousel',
    { carousel: 'Horizontal', vertical: 'Vertical', strip: 'Filmstrip' },
  ],
  ['3D gallery', { gallery: 'Portraits', reel: 'Wide reel' }],
  ['Panels', { shutters: 'Stepped wipe', slices: 'Split shift' }],
  ['Reveal', { gate: 'Gatefold', iris: 'Window' }],
];

export const typeSection = ['Text only', ['wordRoll', 'splitType', 'typeLoop']];
export const layoutSections = [
  typeSection,
  ['Compose', ['full', 'layers', 'sequence']],
  [
    'Type in motion',
    ['headline', 'interleaf', 'programme', 'footnote', 'placard'],
  ],
  ['On a path', ['sundial', 'eight', 'pendulum', 'rail', 'perimeter']],
  ['Graphic cuts', ['diagonal', 'corner', 'punch', 'elbow', 'bookmark']],
  ['Photo walls', ['cross', 'salon', 'quilt', 'horizon', 'atlas']],
  ['Posters', ['folio', 'specimen', 'catalogue']],
  ['Image and type', ['byline', 'proof', 'broadside']],
  ['Transitions', ['gate', 'passage', 'mount', 'shutters']],
  ['Paired images', ['accordion', 'counter', 'splice']],
  ['Prints', ['scatter', 'dossier', 'offset']],
  ['Tracks', ['ribbon', 'stepshelf', 'scrolls']],
  ['Collections', ['lightbox', 'tunnel', 'mobile']],
  ['Carousels', ['carousel', 'gallery', 'arc']],
  ['In depth', ['orbit', 'drum', 'helix']],
  ['Cards', ['fan', 'deck', 'echo']],
  ['Rotation', ['spiral', 'bloom', 'pivot']],
  ['Grids', ['columns', 'domino', 'weave']],
  ['Titles', ['poster', 'chapter', 'ticker']],
];

const index = new Map();
for (const [name, variants] of families) {
  const root = Object.keys(variants)[0];
  for (const id of Object.keys(variants))
    index.set(id, { name, variants, root });
}
export function familyOf(id) {
  return index.get(id) || { name: layouts[id]?.name, root: id };
}

export function menuSections(slide, assets, all) {
  const items = (slide.materials || []).filter(Boolean);
  const n = items.length;
  const current = familyOf(slide.layout).root;
  const website = assets.some((a) => a.website && a.id === items[0]?.assetId);
  const grid = n === 3 ? 'trio' : n >= 4 ? 'grid' : 'columns';
  // Favor layouts that use the whole selection without empty slots.
  const suggested =
    n === 1
      ? ['full', 'layers', 'folio', 'sequence', 'poster', 'specimen']
      : ['rail', 'carousel', 'columns', 'orbit', 'headline', 'layers'];
  if (website)
    suggested.sort((a, b) => Number(b === 'layers') - Number(a === 'layers'));
  const groups = all ? layoutSections : [['', suggested]];
  const variant = (root) => {
    if (current === root) return slide.layout;

    if (root === 'columns') return n > 4 ? 'shuffle' : grid;
    if (root === 'sequence') return n === 1 ? 'pan' : 'cadence';
    return root;
  };
  return groups.map(([name, ids]) => [name, ids.map(variant)]);
}

export function layoutHint(slide) {
  const count = slide.materials?.filter(Boolean).length ?? 0;
  const id = slide.layout;
  if (
    count === 1 &&
    layouts[id].cycle &&
    !['pan', 'chapter', 'ticker', 'poster'].includes(id)
  )
    return 'Add a second image in Media to see movement.';
  if (count < 3 && id === 'reverse')
    return 'Ping-pong changes the order with three or more images.';
  if (slide.cuts && id === 'grid')
    return 'The last tile cycles through the remaining images.';
  if (slide.cuts && id === 'rows') return 'Only the bottom image changes.';
  return descriptions[id];
}

export const descriptions = {
  ...Object.fromEntries(
    Object.entries(editions).map(([id, [, description]]) => [id, description]),
  ),
  layers: 'Drag each centered layer to move it. The first item is on top.',
  wordRoll: 'Roll a column of words through the center.',
  splitType: 'Replace a phrase in staggered horizontal slices.',
  typeLoop: 'Loop text in alternating directions.',
  full: 'One image fills the slide.',
  center: 'One image fits inside a border.',
  overlay: 'The first item stays on top as the rest change behind it.',
  inset: 'The second item sits inside the first.',
  rows: 'Two images, one above the other.',
  columns: 'Two images side by side.',
  trio: 'One wide image above two smaller ones.',
  grid: 'Four images share the slide.',
  sequence: 'Cut directly from one image to the next.',
  reverse: 'Play forward, then backward.',
  pan: 'Move across each image before the next cut.',
  carousel: 'Slide sideways between images.',
  vertical: 'Slide up or down between images.',
  strip: 'A continuous strip with the next image in view.',
  gallery: 'Tilt nearby images toward the center.',
  reel: 'Wide images roll past each other vertically.',
  arc: 'Photos follow a curved track.',
  orbit: 'Photos turn in a ring around a central image.',
  drum: 'Photos wrap around a rotating cylinder.',
  helix: 'Photos travel along an S-shaped path.',
  fan: 'Photos swing around a common hinge.',
  deck: 'Slide the top card away to reveal the next.',
  echo: 'Moving images leave a trail of copies.',
  spiral: 'Photos turn and grow as they come forward.',
  bloom: 'Photos rotate around an open center.',
  pivot: 'Each photo swings in from a corner.',
  shuffle: 'Replace one tile at a time in a grid.',
  domino: 'Six tiles turn over in a wave.',
  weave: 'Three columns move in opposite directions.',
  iris: 'A rectangular window opens from a point you choose.',
  shutters: 'An advancing stepped edge reveals a still image.',
  slices: 'Wider strips ease into place at different times.',
  poster: 'Frame each photo with a title and caption.',
  chapter: 'Alternate photos with full-screen text.',
  ticker: 'A line of text scrolls across the photos.',
};

// Show the action, not the identical first frame of every transition.
export function samplePosition(item) {
  const end = beatsOf(item)[0]?.end || 1;
  if (['chapter', 'broadside'].includes(item.layout)) return 0.5 * end;
  if (item.layout === 'cadence') return beatsOf(item)[1]?.start || 0;
  if (item.layout === 'punch') return 0.72 * end;
  if (
    ![
      'diagonal',
      'corner',
      'elbow',
      'bookmark',
      'gate',
      'mount',
      'passage',
      'offset',
      'lightbox',
      'iris',
      'echo',
      'shutters',
      'slices',
      'carousel',
      'vertical',
      'domino',
      'pivot',
    ].includes(item.layout)
  )
    return 0;
  const middle = ['linear', 'glide'].includes(item.motion);
  const travel = Math.min(
    0.76,
    (item.transition ?? 1.21) / (durationOf(item) * end),
  );
  return end * (middle ? 0.5 : 1 - travel * 0.5);
}
