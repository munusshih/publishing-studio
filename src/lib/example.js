import { artworkDefaults } from './asset-library.js';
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
