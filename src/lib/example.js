import { artworkDefaults, findLibraryAsset } from './asset-library.js';
import { newPublication, normalizePublication } from './publication.js';
export function example() {
  const p = newPublication();
  p.id = 'a87088a8-3e46-49a3-85ef-7ca58cbb43f0';
  p.title = 'CoAssembly / A shared practice';
  p.templateId = 'together';
  p.settings.font = 'serif';
  p.settings.theme = 'coassembly';

  p.credits = 'CoAssembly Design co-op';
  p.caption =
    'Meet CoAssembly, a design co-op working across brand identity, creative technology and experimental publishing. We bring cultural research and community-oriented methods to long-term collaboration.\n\nA worker-owner is both a worker and a co-owner: sharing responsibility, decisions and the outcomes of the work.\n\nSay hello: hi@coassembly.work\n\nAdapted from coassembly.work, introduction and worker-owners pages.';
  const copy = [
    [
      'Good work.\nBetter together.',
      'A little introduction to our design co-op.',
    ],
    [
      'Three ways\nwe work.',
      'Brand identity.\nCreative technology.\nExperimental publishing.',
    ],
    [
      'Workers.\nAnd owners.',
      'We share responsibility, decision-making power and the outcomes of our work.',
    ],
    [
      'Long-term\nby design.',
      'Cultural research and community-oriented methods help us build relationships that last.',
    ],
    [
      'A project?\nA question?\nA small spark?',
      'Have a project, a question or a small spark?\nhi@coassembly.work',
    ],
  ];
  p.slides = copy.map(([headline, body], i) => ({
    id: `b87088a8-3e46-49a3-85ef-7ca58cbb43f${i}`,
    headline,
    body,
    assetId: '',
    alt: `Slide ${i + 1}: ${headline.replaceAll('\n', ' ')} ${body}`,
    focal: { x: 0.5, y: 0.5 },
  }));
  p.provenance = {
    sources: [
      'coassembly.work/src/pages/index.mdx',
      'coassembly.work/src/pages/worker-owners.mdx',
    ],
    note: 'Editorial adaptation of existing CoAssembly introduction and worker-owner definition. Illustrations copied from the existing website; no AI-generated images.',
  };
  const result = normalizePublication(p);
  result.slides[1].artwork = [
    { ...artworkDefaults('coa-digital'), x: 520, y: 830, scale: 1.2 },
  ];
  result.slides[2].artwork = [
    { ...artworkDefaults('protocol-member-team'), x: 290, y: 800, scale: 1.6 },
  ];
  result.slides[3].artwork = [
    { ...artworkDefaults('coa-editorial'), x: 560, y: 830, scale: 1.2 },
  ];
  result.slides[4].artwork = [
    { ...artworkDefaults('coa-tzu'), x: 160, y: 880, rotation: 8 },
    { ...artworkDefaults('coa-mor'), x: 620, y: 880, rotation: -8 },
  ];
  return result;
}

// The introductory series uses ordinary editable media, layouts and type.
// Only apply this to the original five-part introduction, never to member drafts.
export function composeIntroduction(input) {
  const p = normalizePublication(input);
  p.templateId = 'media';
  p.canvas = { width: 1080, height: 1350 };
  const black = '#191912',
    cream = '#f6f3e8',
    orange = '#ff6035',
    mint = '#c1e3c9',
    blue = '#2326c7';
  const layer = (text, y, size, ink = black, x = 0, typeface = 'sans') => ({
    text,
    x,
    y,
    size,
    ink,
    typeface,
  });
  const media = (...ids) =>
    ids.map((assetId) => {
      if (!p.assets.some((a) => a.id === assetId))
        p.assets.push({ ...findLibraryAsset(assetId) });
      return { assetId, fit: 'contain' };
    });
  const [intro, services, owners, work, contact] = p.slides;
  function arrange(
    s,
    layout,
    background,
    options,
    materials,
    layers,
    motion = 'smooth',
  ) {
    Object.assign(s, {
      templateId: 'media',
      layout,
      settings: { ...s.settings, background },
      motion,
      duration: 10,
      materials,
      textLayers: layers,
      layoutOptions: { [layout]: options },
      typeface: 'sans',
      ink: background === blue ? cream : black,
    });
  }
  const wrap = (text, limit) =>
    text
      .split('\n')
      .map((line) =>
        line
          .split(' ')
          .reduce(
            (lines, word) => {
              if (lines.at(-1).length + word.length + 1 > limit)
                lines.push(word);
              else lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim();
              return lines;
            },
            [''],
          )
          .join('\n'),
      )
      .join('\n');
  const mast = (ink = black) => [
    layer('CoAssembly', -604, 25, ink, -390, 'dm'),
  ];
  const faces = ['coa-mor', 'coa-tzu', 'coa-munus'];
  arrange(
    intro,
    'strip',
    orange,
    { size: 64, offsetY: 10, gap: 8 },
    media(...faces),
    [
      ...mast(),
      layer(intro.headline.split('\n')[0], -387, 114),
      layer(
        intro.headline.split('\n').slice(1).join(' '),
        -218,
        103,
        black,
        0,
        'serif',
      ),
      layer(intro.body, 552, 31),
    ],
    'linear',
  );
  const items = services.body.split(/\n|, | and |\. /).filter(Boolean);
  services.textCards = items.map(
    (s) =>
      s[0].toUpperCase() + s.slice(1).replace(/\.$/, '').replace(' ', '\n'),
  );
  arrange(
    services,
    'splitType',
    blue,
    {
      count: 1,
      total: 1,
      rule: 1,
      slices: 5,
      delay: 36,
      titleY: 50,
      titleSize: 90,
    },
    media('coa-digital'),
    [
      ...mast(cream),
      layer(
        services.headline.replaceAll('\n', ' '),
        -450,
        48,
        cream,
        0,
        'serif',
      ),
    ],
  );
  arrange(
    owners,
    'poster',
    mint,
    { height: 554, margin: 80, count: 1, rule: 1, titleSize: 66, titleY: 147 },
    media('protocol-member-team', 'protocol-allocation-clock-team'),
    [...mast(), layer(wrap(owners.body, 38), 510, 31)],
  );
  arrange(
    work,
    'carousel',
    cream,
    { size: 48, offsetY: 3, gap: 95 },
    media('coa-editorial', 'coa-digital'),
    [
      ...mast(),
      layer(work.headline.replaceAll('\n', ' '), -412, 97, black, 0, 'serif'),
      layer(wrap(work.body, 33), 500, 30),
    ],
    'glide',
  );
  contact.textCards = contact.headline
    .split('\n')
    .flatMap((line) => (line.length > 16 ? line.split(' ') : [line]));
  arrange(
    contact,
    'wordRoll',
    orange,
    { visible: 2, spacing: 20, titleSize: 93, titleY: -31 },
    media('coa-tzu', 'coa-mor'),
    [
      ...mast(),
      layer(contact.body.split('\n').at(-1), 520, 64, black, 0, 'serif'),
    ],
  );
  return p;
}
