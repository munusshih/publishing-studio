// Each design is a pure function of its current beat. The same placements
// are used for direct manipulation, thumbnails, playback and video export.
import { studies, studyTitles } from './studies.js';
export const editions = {
  ...studies,
  cadence: [
    'Photo edit',
    'Alternate full photographs with a changing print on a fixed margin.',
  ],
  folio: [
    'Folio',
    'A still masthead above a sliding plate and a running caption.',
  ],
  catalogue: ['Catalogue', 'A narrow index beside a changing picture.'],
  specimen: ['Specimen', 'Open the image between two lines of type.'],
  byline: ['Byline', 'One large plate and the following detail above a title.'],
  proof: ['Proof', 'A film contact strip beneath a featured photograph.'],
  broadside: [
    'Broadside',
    'A cut from a headline to two full-height photographs.',
  ],
  gate: ['Gatefold', 'Two leaves slide apart to reveal the next spread.'],
  passage: ['Passage', 'A moving edge carries a second scene into view.'],
  mount: ['Slide mount', 'Open a small centered print into a full photograph.'],
  offset: ['Offset', 'Two prints exchange the foreground on an angled path.'],
  accordion: [
    'Accordion',
    'Three panels trade space around the central image.',
  ],
  counter: ['Counterflow', 'Adjacent film strips move in opposite directions.'],
  splice: ['Splice', 'A shifting join connects two full photographs.'],
  stepshelf: ['Staircase', 'A diagonal run of prints advances by one place.'],
  scrolls: ['Waterfall', 'Three tracks pass at staggered heights.'],
  ribbon: ['Ribbon', 'Move a row of prints along an inclined line.'],
  mobile: ['Mobile', 'Upright photographs float around an elliptical path.'],
  tunnel: ['Tunnel', 'Larger prints frame a receding stack of photos.'],
  dossier: ['Dossier', 'Turn over an indexed stack of offset photographs.'],
  scatter: ['Pinboard', 'Accumulate a set of prints one at a time.'],
  lightbox: ['Light table', 'Move from an overview to one enlarged image.'],
};
export const editorial = new Set([
  ...studyTitles,
  'folio',
  'catalogue',
  'specimen',
  'byline',
  'proof',
  'broadside',
]);
const page = [0, 0, 1080, 1350];
const rect = (i, x, y, w, h, angle = 0) => ({ i, frame: [x, y, w, h], angle });
const center = (i, x, y, w, h, angle = 0) =>
  rect(i, x - w / 2, y - h / 2, w, h, angle);
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const offsetAt = (k, n) => ((k % n) + n) % n;
export function composeEdition(id, at, n, k, travel, p, o, canvas) {
  const m = o.margin ?? 44,
    b = 1080 - 2 * m,
    g = o.gap ?? 16,
    s = (o.size ?? 100) / 100;
  const angle = ((o.angle ?? 16) * Math.PI) / 180;
  const count = Math.min(n, 5),
    swing = Math.sin(Math.PI * p);
  const track = (d) => d - travel;
  const place = (d, x, y, w, h, a = 0) => center(at(d), x, y, w * s, h * s, a);
  // Both halves of a moving crop end at the same registration.
  const plate = (x, y, w, h) =>
    [0, 1].map((d) => ({
      ...rect(at(d), x + (d - p) * w * 0.22, y, w, h),
      mask: [x + (d ? (1 - p) * w : 0), y, (d ? p : 1 - p) * w, h],
    }));
  switch (id) {
    case 'cadence': {
      if (n < 2 || k % 4 === 0) return [{ i: at(0), frame: page }];
      // One subject per cut. The print changes scale and registration
      // with the rhythm, with a full-bleed hero every fourth beat.
      const pose = k % 4;
      if (pose === 1) return [center(at(0), 540, 675, b, 1350 - m * 2)];
      const w = (b - g) * (pose === 2 ? 0.66 : 0.8);
      return [
        rect(
          at(0),
          pose === 2 ? 1080 - m - w : m,
          (1350 - 1.14 * w) / 2,
          w,
          w * 1.14,
        ),
      ];
    }
    case 'folio':
      if (canvas && canvas.width / canvas.height > 1.18)
        return plate(390, m, 690 - m, 1350 - m * 2);
      return plate(m, 255, b, 945);
    case 'catalogue':
      return [
        rect(at(0), 390, m, 690 - m, 1350 - 2 * m),
        {
          ...rect(at(1), 390, m, 690 - m, 1350 - 2 * m),
          mask: [
            390,
            m + (1 - p) * (1350 - 2 * m),
            690 - m,
            (1350 - 2 * m) * p,
          ],
        },
      ];
    case 'specimen': {
      if (o.variation) return plate(m, 336, b, 678);
      const h = 678 - 248 * swing;
      return [rect(at(p < 0.5 ? 0 : 1), m, 675 - h / 2, b, h)];
    }
    case 'byline': {
      const seam = 660 - 207 * swing;
      return [
        rect(at(p < 0.5 ? 0 : 1), m, m, seam - m - g / 2, 936 - m),
        rect(
          at(p < 0.5 ? 1 : 2),
          seam + g / 2,
          345,
          1080 - m - seam - g / 2,
          591,
        ),
      ];
    }
    case 'proof': {
      const width = (b - 4 * g) / 5;
      return [
        rect(at(p < 0.5 ? 0 : 1), m, 184, b, 850),
        ...seq(6, (j) => ({
          ...rect(
            at(j - 2),
            m + (j - p) * (width + g),
            1034 + g,
            width,
            233 - g,
          ),
          mask: [m, 1034 + g, b, 233],
        })),
      ];
    }
    case 'broadside': {
      const open = ease(1 - Math.abs(2 * travel - 1) * 1.6);
      return [
        rect(at(0), -540 * open, 0, 540 - g / 2, 1350),
        rect(at(1), 540 + g / 2 + 540 * open, 0, 540 - g / 2, 1350),
      ].map((v, j) => ({ ...v, i: at(j + (travel >= 0.5 ? 1 : 0)) }));
    }
    case 'gate': {
      const cut = (1080 * (o.split ?? 50)) / 100;
      return [
        { i: at(1), frame: page },
        ...[-1, 1].map((sign) => {
          const dx = sign < 0 ? -p * cut : p * (1080 - cut);
          return {
            ...rect(at(0), dx, 0, 1080, 1350),
            mask: [
              (sign < 0 ? 0 : cut) + dx,
              0,
              sign < 0 ? cut : 1080 - cut,
              1350,
            ],
          };
        }),
      ];
    }
    case 'passage':
      return plate(0, 0, 1080, 1350);
    case 'mount': {
      const start = 1 - p;
      return [
        { i: at(0), frame: page },
        center(
          at(1),
          540,
          675,
          1080 * p,
          1350 * p * (1 - 0.32 * start),
          -angle * start,
        ),
      ];
    }
    case 'offset': {
      if (o.variation) {
        // Only the front print leaves the stack. Register the next two
        // prints in exactly the same poses at the end of the beat.
        return [2, 1, 0].map((d) => {
          const t = d - p,
            side = clamp(t),
            leave = clamp(-t);
          return place(
            d,
            470 + side * 140 - 1060 * leave,
            596 + side * 158 + 100 * leave,
            771 - side * 105,
            936 - side * 103,
            angle * (1 - 2 * side - leave),
          );
        });
      }
      // Bring the next print forward only once the two edges have separated.
      const around = (d, t, side) =>
        place(
          d,
          540 + side * (64 + 411 * Math.sin(Math.PI * t)),
          675 + side * 128,
          660 + 125 * Math.cos(Math.PI * t),
          865 + 137 * Math.cos(Math.PI * t),
          -side * angle,
        );
      const cards = [around(0, p, -1), around(1, 1 - p, 1)];
      // Positions alternate each beat to keep the center print registered.
      if (k % 2)
        for (const card of cards) {
          const [x, y, w, h] = card.frame;
          card.frame = [1080 - x - w, 1350 - y - h, w, h];
          card.angle *= -1;
        }
      return p < 0.5 ? cards.reverse() : cards;
    }
    case 'accordion': {
      const W = (o.split ?? 60) * 10.8,
        side = (1080 - W) / 2;
      if (o.variation) {
        const step = W + g;
        const reach = Math.ceil(540 / step) + 1;
        return seq(2 * reach + 2, (j) =>
          center(at(j - reach), 540 + (j - reach - p) * step, 675, W, 1350),
        );
      }
      const stops = [
        -side * p,
        side * (1 - p),
        side + W * (1 - p) + side * p,
        1080 - side * p,
        1080 + side * (1 - p),
      ];
      return seq(4, (j) => {
        const w = stops[j + 1] - stops[j];
        return {
          ...center(at(j - 1), stops[j] + w / 2, 675, Math.max(W, w), 1350),
          mask: [stops[j] + g / 2, 0, w - g, 1350],
        };
      });
    }
    case 'counter': {
      return [0, 1].flatMap((c) =>
        [-1, 0, 1, 2].map((d) =>
          rect(
            at(d + c),
            c * (540 + g / 2),
            351 + (d - p) * (c ? -1 : 1) * (648 + g),
            540 - g / 2,
            648,
          ),
        ),
      );
    }
    case 'splice': {
      if (o.variation) {
        const cut = 1080 * (1 - p),
          gutter = Math.min(g, cut, 1080 - cut);
        return [
          {
            ...rect(at(0), -86 * p, 0, 1080, 1350),
            mask: [0, 0, cut - gutter / 2, 1350],
          },
          {
            ...rect(at(1), 86 * (1 - p), 0, 1080, 1350),
            mask: [cut + gutter / 2, 0, 1080 - cut - gutter / 2, 1350],
          },
        ];
      }
      const cut = 540 + 392 * Math.cos(Math.PI * 2 * travel);
      return [0, 1].map((j) => ({
        ...rect(
          at(j + (travel > (j ? 0.8 : 0.45) ? 1 : 0)),
          j ? cut * 0.18 : (cut - 1080) * 0.18,
          0,
          1080,
          1350,
        ),
        mask: [j ? cut + g / 2 : 0, 0, (j ? 1080 - cut : cut) - g / 2, 1350],
      }));
    }
    case 'stepshelf':
      return seq(9, (j) => {
        const d = j - 4,
          t = track(d);
        return place(
          d,
          540 + t * (288 + g),
          675 + (o.variation ? t : Math.floor(t + 0.5)) * 248,
          287,
          375,
        );
      });
    case 'scrolls':
      return seq(3, (j) =>
        seq(7, (v) => {
          const d = v - 3,
            t = track(d);
          return rect(
            at(d + 2 * j),
            j * (360 + g / 3),
            452 + t * (446 + g) + (j - 1) * 166,
            360 - (g * 2) / 3,
            446,
          );
        }),
      ).flat();
    case 'ribbon':
      return seq(7, (j) => {
        const d = j - 3,
          t = track(d) * (454 * s + g);
        return place(
          d,
          540 + t * Math.cos(angle),
          675 + t * Math.sin(angle),
          454,
          574,
          angle,
        );
      });
    case 'mobile': {
      const total = Math.max(4, Math.min(n, 8));
      return seq(total + 1, (j) => {
        const d = j - Math.floor((total - 1) / 2),
          t = d - travel,
          a = (t * 2 * Math.PI) / total;
        const factor = ease(total / 2 - Math.abs(t)) * (1 + 0.24 * Math.cos(a));
        const radius = (o.radius ?? 100) / 100;
        return {
          ...place(
            d,
            540 + 381 * radius * Math.sin(a),
            675 + 427 * radius * Math.cos(a),
            389 * factor,
            447 * factor,
          ),
          z: Math.cos(a),
        };
      }).sort((a, b) => a.z - b.z);
    }
    case 'tunnel': {
      if (o.variation) {
        const width = (0.5 * s * (1 - p) + p) * 1080;
        const incoming = center(
          at(1),
          540 + Math.sin(angle) * (1 - p) * 240,
          675,
          width,
          width * 1.25,
        );
        const small = place(
          2,
          540 + Math.sin(angle) * 240,
          675,
          540 * p * p,
          675 * p * p,
        );
        return [rect(at(0), 0, 0, 1080, 1350), incoming, small];
      }
      // Each near frame exits past the edge just as a new center detail arrives.
      return seq(6, (j) => {
        const d = j - 1,
          t = d - p,
          scale = 1.09 * Math.exp(-0.52 * t) * ease(4 - t);
        return place(
          d,
          540 + 127 * Math.sin(t * angle),
          675,
          1080 * scale,
          1350 * scale,
        );
      }).filter((r) => r.frame[2] > 1);
    }
    case 'dossier':
      return seq(5, (j) => {
        const d = 4 - j,
          t = d - p,
          scale = 1 - 0.055 * clamp(t / 4) * 4,
          top = Math.max(-t, 0);
        return place(
          d,
          540 + top * 1330,
          807 - 124 * Math.min(3, t),
          855 * scale,
          895 * scale,
          angle * top,
        );
      });
    case 'scatter': {
      const poses = [
        [397, 363, -0.6],
        [705, 858, 0.45],
        [333, 967, 0.3],
        [741, 416, -0.4],
        [535, 623, 0.13],
      ];
      return seq(count, (j) => {
        const d = j - count + 1;
        const [x, y, a] = poses[offsetAt(k + d, n) % 5];
        return place(d, x, y, 564, 650, a * angle);
      });
    }
    case 'lightbox': {
      const z = o.variation
        ? ease((p - 0.07) / 0.23) * (1 - ease((p - 0.68) / 0.25))
        : ease((swing - 0.18) / 0.82);
      const j = k % 4;
      const cell = (l) => [
        270 + 540 * (l % 2),
        337.5 + 675 * Math.floor(l / 2),
      ];
      const tiles = seq(4, (l) =>
        center(at(l), ...cell((j + l) % 4), 540 - g, 675 - g),
      );
      const first = tiles.shift();
      const [x, y] = cell(j);
      return [
        ...tiles,
        center(
          first.i,
          x + (540 - x) * z,
          y + (675 - y) * z,
          540 - g + (540 + g) * z,
          675 - g + (675 + g) * z,
        ),
      ];
    }
  }
}
