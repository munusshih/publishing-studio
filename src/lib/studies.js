// Compositions use the short side as a physical unit and convert back to
// the shared 4:5 coordinates for selection, on-canvas edits and export.
export const studies = {
  headline: [
    'Headline',
    'Set a large heading beside a photograph that changes from the baseline.',
  ],
  interleaf: ['Interleaf', 'Two photographs part around a line of type.'],
  programme: [
    'Programme',
    'An oversized, editable number shares the stage with a changing print.',
  ],
  footnote: [
    'Footnote',
    'A lead image and two smaller references move past a fixed caption.',
  ],
  placard: ['Placard', 'Corner photographs orbit a central title.'],
  sundial: [
    'Sundial',
    'Prints tilt around a fixed point like the hands of a clock.',
  ],
  eight: [
    'Figure eight',
    'Pictures cross in two loops, coming forward on alternate sides.',
  ],
  pendulum: [
    'Pendulum',
    'A suspended row swings through the frame one print at a time.',
  ],
  rail: ['Runway', 'A line of small frames unfolds into one large photograph.'],
  perimeter: [
    'Perimeter',
    'A procession of upright prints follows the four sides of the canvas.',
  ],
  diagonal: [
    'Diagonal',
    'A single slanted edge moves across two stationary photographs.',
  ],
  corner: [
    'Corner cut',
    'An image folds back to a corner in two measured steps.',
  ],
  punch: [
    'Punch in',
    'Cut from a whole image to two progressively tighter details.',
  ],
  elbow: [
    'Right angle',
    'The current image exits sideways while another rises from below.',
  ],
  bookmark: [
    'Bookmark',
    'A small print stays in view while the scene changes behind it.',
  ],
  cross: [
    'Crossing',
    'Horizontal and vertical tracks take turns passing in front.',
  ],
  salon: [
    'Salon',
    'A moving exhibition wall alternates large works with pairs of small prints.',
  ],
  quilt: ['Mosaic', 'Three photographs trade space at a moving junction.'],
  horizon: [
    'Horizon',
    'Two rows meet at a sliding horizon, changing one row at a time.',
  ],
  atlas: [
    'Atlas',
    'Move an entire sheet of photographs to bring the next one into the center.',
  ],
};
export const studyTitles = new Set([
  'headline',
  'interleaf',
  'programme',
  'footnote',
  'placard',
]);
const seq = (n, fn) => Array.from({ length: n }, (_, j) => fn(j));
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const tau = 2 * Math.PI;
const mix = (a, b, p) => a + (b - a) * p;

export function composeStudy(id, at, k, n, travel, p, o, size) {
  const short = Math.min(size.width, size.height),
    W = size.width / short,
    H = size.height / short;
  const wide = W > 1.18,
    X = 1080 / W,
    Y = 1350 / H;
  const g = (o.gap ?? 16) / 1080,
    m = (o.margin ?? 44) / 1080,
    s = (o.size ?? 100) / 100,
    a = ((o.angle ?? 18) * Math.PI) / 180,
    radius = (o.radius ?? 100) / 100;
  const frame = (x, y, w, h) => [x * X, y * Y, w * X, h * Y];
  const box = (d, x, y, w, h, angle = 0) => ({
    i: at(d),
    frame: frame(x, y, w, h),
    angle,
  });
  const card = (d, x, y, w, h, r = 0) => box(d, x - w / 2, y - h / 2, w, h, r);
  const page = (d) => box(d, 0, 0, W, H);
  const crop = (shot, x, y, w, h) => ({ ...shot, mask: frame(x, y, w, h) });
  const byDepth = (shots) =>
    shots.filter((v) => v.frame[2] > 0.1).sort((a, b) => a.z - b.z);
  const change = p < 0.5 ? 0 : 1;
  const arc = Math.sin(Math.PI * p);
  switch (id) {
    case 'headline': {
      const x = wide ? 0.44 * W : m,
        y = wide ? m : 0.43 * H;
      const w = W - x - m,
        h = H - y - m;
      return [
        box(0, x, y, w, h),
        crop(
          box(1, x, y + (1 - p) * h * 0.18, w, h),
          x,
          y + h * (1 - p),
          w,
          h * p,
        ),
      ];
    }
    case 'interleaf': {
      const h = H * (0.4 - 0.076 * arc) - m;
      const w = Math.min(W - 2 * m, 1.8 * h);
      return [
        box(change, m, m, w, h),
        box(1 + change, W - m - w, H - m - h, w, h),
      ];
    }
    case 'programme': {
      const w = Math.min(0.56 * W, 0.84) * s,
        h = Math.min(0.62 * H, 0.94) * s;
      return [0, 1].map((d) =>
        crop(
          box(d, W - m - w + (d - p) * (w + g), m, w, h),
          W - m - w,
          m,
          w,
          h,
        ),
      );
    }
    case 'footnote': {
      const x = wide ? W * 0.38 : m,
        y = wide ? m : H * 0.27;
      const w = W - x - m,
        h = H - y - m;
      const side = (w - g) * 0.31;
      return [
        box(change, x, y, w - g - side, h),
        ...seq(3, (j) =>
          crop(
            box(
              j + 1,
              W - m - side,
              y + ((j - p) * (h + g)) / 2,
              side,
              (h - g) / 2,
            ),
            W - m - side,
            y,
            side,
            h,
          ),
        ),
      ];
    }
    case 'placard': {
      const points = [
        [0.19, 0.16],
        [0.81, 0.16],
        [0.81, 0.84],
        [0.19, 0.84],
      ];
      const w = 0.294 * s,
        h = 0.246 * s;
      return seq(4, (j) => {
        const [x, y] = points[j],
          [u, v] = points[(j + 3) % 4];
        if (o.variation) {
          // Hold the four corners still. Cut in reading order in opposing pairs.
          const step = j % 2 === 0 ? 0.32 : 0.78;
          return card(j + Number(p >= step), x * W, y * H, w, h);
        }
        const shrink = 1 - 0.24 * arc;
        return card(
          j === 0 ? change * 4 : j,
          mix(x, u, p) * W,
          mix(y, v, p) * H,
          w * shrink,
          h * shrink,
        );
      });
    }
    case 'sundial': {
      if (o.variation) {
        const count = Math.min(10, n);
        const r = 0.35 * radius;
        return byDepth(
          seq(count + 1, (j) => {
            const d = j - Math.floor(count / 2);
            const t = d - travel;
            const b = (t * tau) / count + a;
            const edge =
              n === count
                ? Number(j < count)
                : ease(Math.min(j + 1 - travel, count - j + travel));
            const w = Math.min(0.285, 1.5 / count) * s * edge;
            return {
              ...card(
                d,
                W / 2 + r * Math.sin(b),
                H / 2 - r * Math.cos(b),
                w,
                w * 1.23,
              ),
              z: Math.cos(b),
            };
          }),
        );
      }
      const r = 0.32 * radius;
      return seq(10, (j) => {
        const t = j - 4 - travel,
          b = (t * tau) / 9 + a;
        const scale = ease(4.5 - Math.abs(t)) * s;
        return {
          ...card(
            j - 4,
            W / 2 + r * Math.sin(b),
            H / 2 - r * Math.cos(b),
            0.27 * scale,
            0.395 * scale,
            b,
          ),
          z: -Math.abs(t),
        };
      }).sort((l, r) => l.z - r.z);
    }
    case 'eight': {
      return byDepth(
        seq(11, (j) => {
          const t = j - 5 - travel,
            b = (t * tau) / 10,
            z = Math.cos(b);
          const scale = (0.24 + 0.14 * z) * s * ease(5 - Math.abs(t));
          const x = 0.32 * radius * Math.sin(b),
            y = 0.22 * radius * Math.sin(2 * b);
          return {
            ...card(
              j - 5,
              W * (0.5 + (wide ? x : y)),
              H * (0.5 + (wide ? y : x)),
              scale,
              0.99 * scale,
              a * Math.sin(b),
            ),
            z,
          };
        }),
      );
    }
    case 'pendulum': {
      if (o.variation) {
        return byDepth(
          seq(9, (j) => {
            const t = j - 4 - p;
            const b = t * a;
            const w = 0.54 * s;
            return {
              ...card(
                j - 4,
                W / 2 + t * (w + 0.035) * radius,
                H * 0.52 - 0.15 * (1 - Math.cos(b)),
                w,
                w * 1.26,
                -0.33 * b,
              ),
              z: -Math.abs(t),
            };
          }),
        );
      }
      return byDepth(
        seq(7, (j) => {
          const t = j - 3 - p,
            b = t * a,
            z = Math.cos(b);
          const width = 0.56 * s * ease(2.6 - Math.abs(t));
          return {
            ...card(
              j - 3,
              W / 2 + Math.sin(b) * radius * 1.22,
              H * 0.52 + (z - 1) * 1.22 * radius,
              width,
              width * 1.26,
              -b,
            ),
            z,
          };
        }),
      );
    }
    case 'rail': {
      // The expanded width transfers to the next print, keeping total rail
      // length constant as the leading edge moves.
      const small = 0.185 * s,
        big = Math.min(0.78, W * 0.71) * s,
        D = big - small;
      let x = (W - big) / 2 - (small + g) * (6 + p);
      return seq(14, (j) => {
        const d = j - 6,
          focus = d === 0 ? 1 - p : d === 1 ? p : 0;
        const w = small + D * focus,
          h = 0.24 * s + 0.66 * s * focus;
        const shot = box(d, x, (H - h) / 2, w, h);
        x += w + g;
        return shot;
      });
    }
    case 'perimeter': {
      const path = [
        [0.17, 0.17],
        [0.5, 0.17],
        [0.83, 0.17],
        [0.83, 0.5],
        [0.83, 0.83],
        [0.5, 0.83],
        [0.17, 0.83],
        [0.17, 0.5],
      ];
      return seq(8, (j) => {
        const [x, y] = path[j],
          [u, v] = path[(j + 7) % 8];
        const r = o.variation ? 1 : 1 - 0.32 * arc;
        return card(
          j === 0 && p >= 0.5 ? 8 : j,
          mix(x, u, p) * W,
          mix(y, v, p) * H,
          0.272 * s * r,
          0.302 * s * r,
        );
      });
    }

    case 'diagonal': {
      const run = Math.tan(a) * H,
        edge = (W + run) * (1 - p);
      return [
        page(0),
        {
          ...page(1),
          polygon: [
            [edge * X, 0],
            [1080, 0],
            [1080, 1350],
            [(edge - run) * X, 1350],
          ],
        },
      ];
    }
    case 'corner': {
      const part = (o.split ?? 50) / 100;
      const t = 1 - ease(p / part),
        u = 1 - ease((p - part) / (1 - part));
      const w = W * (0.34 + 0.66 * t) * u,
        h = H * (0.34 + 0.66 * t) * u;
      return [page(1), box(0, W - w, H - h, w, h)];
    }
    case 'punch': {
      if (o.variation) {
        const f = travel < 0.68 ? 1 : 1 + (o.zoom ?? 35) / 100;
        return [box(0, (W * (1 - f)) / 2, (H * (1 - f)) / 2, W * f, H * f)];
      }
      const f =
        1 + ((o.zoom ?? 35) / 100) * (travel < 0.52 ? 0 : travel < 0.8 ? 1 : 2);
      const dx = [0.5, 0.29, 0.66][k % 3];
      return [box(0, W * (1 - f) * dx, H * (1 - f) * 0.5, W * f, H * f)];
    }
    case 'elbow':
      if (o.variation) {
        // Turn the corner inside the same print, keeping the paper covered.
        const x = W * (1 - clamp(p * 1.55));
        const y = H * (1 - clamp((p - 0.35) / 0.65));
        return [page(0), crop(page(1), x, y, W - x, H - y)];
      }
      return [
        box(0, -p * (W + g), 0, W, H),
        box(1, 0, (1 - p) * (H + g), W, H),
      ];
    case 'bookmark': {
      const w = 0.28 * s,
        h = 0.36 * s,
        q = ease(p * 2);
      return [
        page(change),
        card(
          p < 0.5 ? 1 : 0,
          m + w / 2,
          H - m - h / 2,
          (p < 0.5 ? q : 1 - ease(p * 2 - 1)) * w,
          (p < 0.5 ? q : 1 - ease(p * 2 - 1)) * h,
        ),
      ];
    }
    case 'cross': {
      const w = 0.37 * s,
        step = w + g;
      const horizontal = seq(9, (j) =>
          card(j - 4, W / 2 + (j - 4 - p) * step, H / 2, w, w),
        ),
        vertical = seq(9, (j) =>
          card(j - 3, W / 2, H / 2 - (j - 4 - p) * step, w, w),
        );
      return (k + change) % 2
        ? [...horizontal, ...vertical]
        : [...vertical, ...horizontal];
    }
    case 'salon': {
      const h = Math.min(0.88, H * 0.78) * s;
      const large = h * 0.8,
        small = h * 0.48,
        step = large + small + 2 * g;
      return seq(7, (j) => {
        const d = j - 3,
          x = W / 2 - large / 2 + (d - p) * step,
          y = (H - h) / 2;
        return [
          box(d, x, y, large, h),
          box(d + 1, x + large + g, y, small, (h - g) / 2),
          box(d + 2, x + large + g, y + (h + g) / 2, small, (h - g) / 2),
        ];
      }).flat();
    }
    case 'quilt': {
      const r = 0.6 - 0.2 * arc;
      const junction = 0.42 + 0.18 * arc;
      const x = W * r,
        y = H * junction;
      if (wide)
        return [
          box(change, 0, 0, x - g / 2, H),
          box(1 + change, x + g / 2, 0, W - x - g / 2, y - g / 2),
          box(2 + change, x + g / 2, y + g / 2, W - x - g / 2, H - y - g / 2),
        ];
      return [
        box(change, 0, 0, W, H * r - g / 2),
        box(
          1 + change,
          0,
          H * r + g / 2,
          W * junction - g / 2,
          H * (1 - r) - g / 2,
        ),
        box(
          2 + change,
          W * junction + g / 2,
          H * r + g / 2,
          W * (1 - junction) - g / 2,
          H * (1 - r) - g / 2,
        ),
      ];
    }
    case 'horizon': {
      const y =
        H * (0.5 + (o.variation ? 0 : 0.16 * Math.sin(2 * Math.PI * p)));
      const count = wide ? 3 : 2,
        step = (W + g) / count;
      return seq(count, (j) => [
        box(j + Number(p >= 0.75), j * step, 0, step - g, y - g / 2),
        box(
          j + count + Number(p >= 0.25),
          j * step,
          y + g / 2,
          step - g,
          H - y - g / 2,
        ),
      ]).flat();
    }
    case 'atlas': {
      // Keep the same world coordinates at beat boundaries, including the
      // final wrap. The winding route alternates horizontal and vertical moves.
      const cell = 0.48 * s,
        step = cell + g;
      const phase = (d) => Math.cos((tau * d) / Math.max(1, n));
      const y = H / 2 - 0.5 * step * mix(phase(k), phase(k + 1), p);
      const nx = Math.ceil(W / (2 * step)) + 1,
        ny = Math.ceil(H / (2 * step)) + 1;
      return seq(ny * 2 + 1, (r) =>
        seq(nx * 2 + 2, (c) => {
          const dx = c - nx,
            dy = r - ny;
          return card(
            dx + dy * 3,
            W / 2 + step * (dx - p),
            y + dy * step,
            cell,
            cell,
          );
        }),
      ).flat();
    }
  }
}
