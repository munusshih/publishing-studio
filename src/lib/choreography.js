import { letters, pen, drawLetters } from './lettering.js';
import { labelMark, ruleMark, fontStyle, visibleMark } from './marks.js';
export { typeColor } from './lettering.js';
import { editorial } from './editions.js';
import { axes } from './size.js';
import { stripTransition, optionsOf } from './layout-options.js';
// All positions are evaluated in feed pixels. A beat always ends at the next
// print's starting pose, even for short sets or weighted hero shots.
export const motionFamilies = [
  ['In space', { orbit: 'Orbit 3D', drum: 'Drum', domino: 'Domino' }],
  ['In rotation', { spiral: 'Spiral', bloom: 'Rosette', pivot: 'Pivot' }],
  ['Graphic', { weave: 'Weave', iris: 'Iris', slices: 'Split shift' }],
  ['With type', { ticker: 'Ticker', chapter: 'Intertitle', poster: 'Poster' }],
];
export const motionNames = Object.assign(
  {},
  ...motionFamilies.map(([, group]) => group),
);
export const withType = (id) =>
  editorial.has(id) || Object.hasOwn(motionFamilies[3][1], id);
const tau = 2 * Math.PI;
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const whole = [0, 0, 1080, 1350];
const card = (i, x, y, w, h, angle = 0) => ({
  i,
  frame: [x - w / 2, y - h / 2, w, h],
  angle,
});
const range = (n, fn) => Array.from({ length: n }, (_, j) => fn(j));

// Four projected corners, column first. Retain camera distance at each corner
// so the GPU can interpolate texture coordinates in perspective.
function plane(i, x, y, w, yaw, pitch, z) {
  const corners = [];
  for (const u of [-0.5, 0.5])
    for (const v of [-0.5, 0.5]) {
      const side = w * u,
        height = 1.25 * w * v;
      const rx = side * Math.cos(yaw),
        rz = -side * Math.sin(yaw);
      const ry = height * Math.cos(pitch) - rz * Math.sin(pitch);
      const depth =
        1 - (height * Math.sin(pitch) + rz * Math.cos(pitch)) / 1800;
      corners.push([x + rx / depth, y + ry / depth, depth]);
    }
  return { i, frame: whole, quad: corners, z };
}
export function arrange(id, at, n, p, o = {}) {
  const size = (o.size ?? 100) / 100,
    spread = (o.spread ?? 100) / 100;
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const angle = (fallback) => (o.angle == null ? fallback : radians(o.angle));
  switch (id) {
    case 'orbit': {
      // Neighbours travel behind the front print, turning to face the viewer.
      const count = n < 4 ? n * Math.ceil(5 / n) : Math.min(n, 10);
      return range(count, (j) => {
        const d = j - Math.floor((count - 1) / 2),
          a = ((d - p) * tau) / count;
        const depth = Math.cos(a),
          x = 540 + 459 * spread * Math.sin(a);
        const y =
          636 +
          (277 * depth * (o.depth ?? 100)) / 100 +
          (o.tilt == null ? -102 : 459 * Math.sin(radians(o.tilt))) *
            Math.sin(a);
        const w = 351 + 218 * depth;
        const shrink =
          n <= 10 ? 1 : 1 - ease((Math.abs(d - p) - count / 2 + 0.9) / 0.85);
        return plane(
          at(d),
          x,
          y,
          w * shrink * size,
          Math.sin(a) * angle(1.02),
          -0.08,
          depth,
        );
      })
        .filter((s) => s.quad[2][0] - s.quad[0][0] > 1)
        .sort((a, b) => a.z - b.z);
    }
    case 'drum': {
      // The neighbors turn away at the tangent. Keep the entering and
      // leaving edges outside the aperture throughout the handoff.
      const step = angle(0.86);
      return range(6, (j) => {
        const d = j - 2,
          t = d - p;
        const a = t * 0.82;
        const depth = Math.cos(a);
        const turn = Math.max(-1.52, Math.min(1.52, t * step));
        const w =
          (595 + 74 * depth) * size * (1 - ease((Math.abs(t) - 1.52) / 0.74));
        const y = 675 + spread * (751 * Math.sin(a) + 218 * t);
        return plane(at(d), 540, y, w, 0, -turn, depth);
      })
        .filter((s) => Math.abs(s.quad[1][1] - s.quad[0][1]) > 0.1)
        .sort((a, b) => a.z - b.z);
    }
    case 'domino':
      return range(6, (j) => {
        const col = j % 3,
          row = Math.floor(j / 3);
        const lag = (o.delay ?? 36) / 100;
        const phase = ease((p - ((col + row) * lag) / 3) / (1 - lag));
        const turn = phase < 0.5 ? phase : phase - 1;
        return plane(
          at(j + (phase >= 0.5 ? 1 : 0)),
          540 + 345 * (col - 1) * spread,
          675 + 428 * (row - 0.5) * spread,
          330 * size,
          o.axis ? 0 : turn * Math.PI,
          o.axis ? -turn * Math.PI : 0,
          // Keep neighboring prints on distinct planes at the start of a turn.
          j * 0.004,
        );
      });
    case 'spiral': {
      const cards = [];
      for (let d = 6; d >= 0; d--) {
        const u = d - p,
          a = angle(1.32) * u - 1.15;
        const r =
          357 *
          spread *
          Math.sin((Math.min(1, Math.max(0, u / 2)) * Math.PI) / 2);
        const w =
          810 *
          size *
          Math.exp(-0.32 * Math.max(0, u)) *
          ease(6 - u) *
          ease(1 + u);
        if (w > 1)
          cards.push(
            card(
              at(d),
              540 + Math.cos(a) * r - 770 * Math.max(0, -u) ** 2,
              675 + Math.sin(a) * r + 291 * Math.min(0, u),
              w,
              w * 1.22,
              u * 0.4,
            ),
          );
      }
      return cards;
    }
    case 'bloom': {
      const cards = [];
      const count = n < 6 ? n * Math.ceil(6 / n) : Math.min(n, 12);
      for (let d = 0; d < count; d++) {
        const u = d - p,
          a = (u * tau) / count;
        const w = Math.min(345, 2650 / count) * size;
        const r = (368 * (o.radius ?? 100)) / 100;
        if (w > 1)
          cards.push(
            card(
              at(d),
              540 + r * Math.sin(a),
              675 + r * Math.cos(a),
              w,
              w * 1.25,
              -a + radians(o.tilt || 0),
            ),
          );
      }
      return cards.sort((a, b) => a.frame[1] - b.frame[1]);
    }
    case 'pivot':
      return [
        card(
          at(1),
          540 + 550 * spread * (1 - p),
          675 - 632 * spread * (1 - p),
          880 * size,
          1100 * size,
          -angle(Math.PI * 0.5) * (1 - p),
        ),
        card(
          at(0),
          540 - 638 * spread * p,
          675 + 990 * spread * p,
          880 * size,
          1100 * size,
          angle(Math.PI * 0.5) * 1.1 * p,
        ),
      ]
        .map((a, j) => {
          const scale = j === 0 ? ease(p / 0.55) : ease((1 - p) / 0.55);
          const [x, y, w, h] = a.frame;
          return {
            ...a,
            frame: [
              x + (w * (1 - scale)) / 2,
              y + (h * (1 - scale)) / 2,
              w * scale,
              h * scale,
            ],
          };
        })
        .filter((a) => a.frame[2] > 1);
    case 'weave': {
      const cards = [];
      for (let c = 0; c < 3; c++)
        for (let d = -4; d <= 5; d++) {
          const u = d - p,
            dir = c === 1 ? -1 : 1;
          cards.push(
            card(
              at(d + c),
              540 +
                (c - 1) * 380 +
                u * dir * 468 * Math.tan(angle(Math.atan(111 / 468))) * spread,
              675 - (c - 1) * 90 + u * dir * 468 * spread,
              350 * size,
              462 * size,
              -angle(0.233),
            ),
          );
        }
      return cards;
    }
    case 'iris': {
      const x = (o.x ?? 50) * 10.8,
        y = (o.y ?? 50) * 13.5;
      const radius =
        o.x == null && o.y == null
          ? 874
          : Math.hypot(Math.max(x, 1080 - x), Math.max(y, 1350 - y)) + 1;
      return [
        { i: at(o.direction ? 1 : 0), frame: whole },
        {
          i: at(o.direction ? 0 : 1),
          frame: whole,
          circle: [x, y, (o.direction ? 1 - p : p) * radius],
        },
      ];
    }
    case 'slices':
      return stripTransition(at, p, o, false);
    case 'ticker': {
      const gap = o.gap ?? 18,
        h = 536 - ((o.band ?? 250) - 250) / 2;
      return [-2, -1, 0, 1, 2, 3].flatMap((d) => [
        card(at(d), 540 + (d - p) * (776 + gap), 13 + h / 2, 776, h),
        card(at(d + 1), 540 - (d - p) * (617 + gap), 1337 - h / 2, 617, h),
      ]);
    }
    case 'chapter': {
      const part = (1 - (o.pause ?? 24) / 100) / 2;
      return [
        {
          i: at(0),
          frame: [0, -Math.round(1350 * ease(p / part)), 1080, 1350],
        },
        {
          i: at(1),
          frame: [
            0,
            1350 - Math.round(1350 * ease((p - 1 + part) / part)),
            1080,
            1350,
          ],
        },
      ];
    }
    case 'poster': {
      const margin = o.margin ?? 44,
        w = 1080 - margin * 2,
        h = o.height ?? 876,
        y = 764 - h / 2;
      return [0, 1].map((d) => ({
        i: at(d),
        frame: [margin + Math.round((d - p) * (w + 14)), y, w, h],
        mask: [margin, y, w, h],
      }));
    }
  }
}

export function hasTitle(s) {
  return !!(optionsOf(s).showTitle ?? withType(s.layout));
}
export function titleOf(slide) {
  return (
    slide.motionText?.trim() ??
    (slide.headline?.trim() || slide.projectTitle || '')
  );
}
// Return the same measured boxes for hit testing that the renderer used to print the type.
export function drawType(ctx, slide, background, { i, p, k, n }, canvasSize) {
  const { sx, sy, unit } = axes(canvasSize);
  const kx = unit / sx,
    ky = unit / sy;
  const o = optionsOf(slide),
    editing = slide.editingType;
  const title = titleOf(slide),
    caption =
      editing === 'caption'
        ? slide.materials[i]?.label || ' '
        : editing === 'title' && slide.layout === 'chapter'
          ? ''
          : slide.materials[i]?.label?.trim();
  const heading = letters(slide, 'title', background);
  const color = heading.ink;
  const boxes = [];
  const pad = (x) => String(x).padStart(2, '0');
  const font = (size) => fontStyle(heading.typeface, size);
  function mark(fn, ...args) {
    ctx.save();
    ctx.scale(1 / sx, 1 / sy);
    fn(ctx, slide, background, canvasSize, boxes, ...args);
    ctx.restore();
  }
  ctx.save();
  ctx.scale(sx, sy);
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  function printText(text, x, y, paint = pen(heading)) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(kx, ky);
    drawLetters(ctx, text, 0, 0, paint);
    ctx.restore();
  }
  const shift = (key, axis) => o[key + axis] || 0;
  function line(key, text, x, y, width, max, spacing, center = false) {
    const style = letters(slide, key, background),
      paint = pen(style);
    const scale = (o[key + 'Size'] ?? 100) / 100;
    ctx.textAlign = center ? 'center' : 'left';
    ctx.letterSpacing = spacing * scale + 'px';
    ctx.font = fontStyle(style.typeface, max);
    const size =
      Math.min(
        max,
        (max * width) / Math.max(1, ctx.measureText(text).width * kx),
      ) * scale;
    ctx.font = fontStyle(style.typeface, size);
    const w = ctx.measureText(text).width * kx;
    x += shift(key, 'X');
    y += shift(key, 'Y');
    if (editing !== key) printText(text, x, y, paint);
    const start = center ? x - w / 2 : x;
    const previous =
      slide.layout === 'specimen'
        ? undefined
        : boxes.find((b) => b.key === key);
    const left = Math.min(start, previous?.x ?? Infinity);
    const top = Math.min(y - size * ky * 0.52, previous?.y ?? Infinity);
    const right = Math.max(
      start + w,
      previous ? previous.x + previous.w : -Infinity,
    );
    const bottom = Math.max(
      y + size * ky * 0.52,
      previous ? previous.y + previous.h : -Infinity,
    );
    const box = {
      key,
      i,
      x: left,
      y: top,
      w: right - left,
      h: bottom - top,
      size: Math.min(size * kx, previous?.size ?? Infinity),
      spacing: spacing * scale * kx,
      center,
      ...paint,
      weight: paint.weight * kx,
    };
    if (previous) Object.assign(previous, box);
    else boxes.push(box);
  }
  function block(key, text, x, y, width, max, spacing, center = false) {
    const lines = text.split('\n');
    const step = Math.min(max, 1000 / lines.length);
    lines.forEach((l, j) =>
      line(
        key,
        l,
        x,
        y +
          ((j - (lines.length - 1) / 2) *
            step *
            ky *
            (o[key + 'Size'] ?? 100)) /
            100,
        width,
        step,
        spacing,
        center,
      ),
    );
  }
  if (editorial.has(slide.layout)) {
    const m = o.margin ?? 44,
      b = 1080 - m * 2;
    const titleLine = title.replaceAll('\n', ' ').trim();
    const number = (x, y, size, align = 'left') =>
      mark(
        labelMark,
        'counter',
        pad(((k + (p >= 0.5 ? 1 : 0)) % n) + 1),
        x,
        y,
        size,
        align,
      );
    const header = (x, y, w, max, center = false) => {
      if (hasTitle(slide))
        line('title', titleLine, x, y, w, max, -max * 0.045, center);
    };
    const label = (x, y, w) => {
      if (caption) line('caption', caption, x, y, w, 43, -1.2);
    };
    switch (slide.layout) {
      case 'folio':
        header(m, 128, b, 181);
        mark(ruleMark, m, 1237, b, 2);
        label(m, 1290, b - 130);
        number(1080 - m, 1289, 52, 'right');
        break;
      case 'catalogue': {
        const words = titleLine.split(' ');
        number(36, 188, 278);
        mark(ruleMark, 44, 349, 305, 3);
        if (hasTitle(slide))
          block(
            'title',
            words.length > 5
              ? [
                  words.slice(0, 2).join(' '),
                  words.slice(2, 4).join(' '),
                  words.slice(4).join(' '),
                ].join('\n')
              : words.join('\n'),
            39,
            403 + Math.min(words.length, 4) * 41,
            312,
            78,
            -3.4,
          );
        label(44, 1263, 298);
        break;
      }
      case 'specimen': {
        const parts = titleLine.split(' '),
          cut = Math.ceil(parts.length / 2);
        const first = parts.slice(0, cut).join(' '),
          last = parts.slice(cut).join(' ');
        const y = 161 + 110 * Math.sin(p * Math.PI);
        if (hasTitle(slide)) {
          line('title', first, 540, y, b, 264, -12, true);
          if (last) line('title', last, 540, 1350 - y, b, 264, -12, true);
        }
        number(540, 1350 - y, 240, 'center');
        break;
      }
      case 'byline':
        number(1080 - m, 164, 238, 'right');
        header(m, 1104, b, 225);
        label(m, 1270, b);
        break;
      case 'proof':
        header(m, 95, b - 157, 118);
        number(1080 - m, 95, 79, 'right');
        label(m, 1300, b);
        mark(
          ruleMark,
          m + (2 * (b + (o.gap ?? 16))) / 5,
          1271,
          (b - 4 * (o.gap ?? 16)) / 5,
          5,
        );
        break;
      case 'broadside': {
        const words = titleLine.split(' '),
          mid = Math.ceil(words.length / 2);
        if (hasTitle(slide))
          block(
            'title',
            [words.slice(0, mid).join(' '), words.slice(mid).join(' ')]
              .filter(Boolean)
              .join('\n'),
            540,
            675,
            988,
            248,
            -10,
            true,
          );
        break;
      }
    }
  } else if (slide.layout === 'ticker') {
    const band = o.band ?? 250,
      y = 675 + shift('title', 'Y');
    if (visibleMark(o, 'band')) {
      ctx.fillStyle = slide.lettering?.band?.ink || background;
      ctx.fillRect(0, y - band / 2, 1080, band);
      boxes.push({
        key: 'band',
        i: 0,
        x: 0,
        y: y - band / 2,
        w: 1080,
        h: band,
      });
    }
    if (hasTitle(slide)) {
      ctx.fillStyle = color;
      const size = (183 * (o.titleSize ?? 100)) / 100;
      ctx.font = font(size);
      ctx.letterSpacing = (-7 * size) / 183 + 'px';
      const text = title.replaceAll('\n', ' ') + '      ',
        w = Math.max(1, ctx.measureText(text).width * kx);
      const origin =
        shift('title', 'X') + w * p * (o.speed ?? 1) * (o.direction ? 1 : -1);
      if (editing !== 'title')
        for (let x = origin - Math.ceil(origin / w) * w; x < 1080; x += w)
          printText(text, x, y + 1);
      boxes.push({
        key: 'title',
        i,
        x: 0,
        y: y - (size * ky) / 2,
        w: 1080,
        h: size * ky,
        size: size * kx,
        spacing: (-7 * size * kx) / 183,
        center: true,
        ...pen(heading),
        weight: pen(heading).weight * kx,
      });
    }
  } else if (slide.layout === 'poster') {
    if (hasTitle(slide))
      block(
        'title',
        title,
        o.margin ?? 44,
        169,
        1080 - 2 * (o.margin ?? 44),
        title.includes('\n') && o.titleSize == null ? 126 : 251,
        -6,
      );
    if (caption) block('caption', caption, 44, 1274, 780, 52, 0);
    if (visibleMark(o, 'rule', slide, i))
      mark(ruleMark, o.margin ?? 44, 1273, 714, 2, [k / n, 1 / n]);
    mark(
      labelMark,
      'counter',
      pad(k + 1) + ' / ' + pad(n),
      1036,
      1274,
      38,
      'right',
    );
  } else if (slide.layout === 'chapter') {
    mark(
      labelMark,
      'counter',
      '(' + pad(k + 1) + ' / ' + pad(n) + ')',
      540,
      159,
      50,
      'center',
    );
    if (caption || hasTitle(slide)) {
      const label = caption || title,
        words = label.split(/ +/);
      const lines =
        !label.includes('\n') && words.length > 1 && words.length <= 3
          ? words
          : label.split('\n');
      block(
        caption ? 'caption' : 'title',
        lines.join('\n'),
        540,
        675,
        976,
        lines.length === 3 ? 222 : 276,
        -5,
        true,
      );
    }
    mark(labelMark, 'arrow', o.direction ? '↑' : '↓', 540, 1175, 105, 'center');
  } else if (hasTitle(slide))
    block(
      'title',
      title,
      540,
      675,
      slide.isLayer ? (988 * 100) / (o.titleSize ?? 100) : 988,
      148,
      -4,
      true,
    );
  ctx.restore();
  return boxes;
}
