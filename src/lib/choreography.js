import {
  tickerMotions,
  lineTravel,
  lineOffset,
  clipReveal,
  typeMotionOf,
  revealFor,
} from './poster-motion.js';
import { fitLimit, letters, pen, drawLetters, tracking } from './lettering.js';
import { labelMark, ruleMark, fontStyle, visibleMark } from './marks.js';
export { typeColor } from './lettering.js';
import { studyTitles } from './studies.js';
import { editorial } from './editions.js';
import { axes } from './size.js';
import { stripTransition, optionsOf } from './layout-options.js';
// All positions are evaluated in feed pixels. A beat always ends at the next
// print's starting pose, even for short sets or weighted hero shots.
export const motionFamilies = [
  ['In space', { orbit: 'Orbit 3D', drum: 'Drum', domino: 'Domino' }],
  ['In rotation', { spiral: 'Spiral', bloom: 'Rosette', pivot: 'Pivot' }],
  ['Graphic', { weave: 'Weave', iris: 'Window', slices: 'Split shift' }],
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
      // Project both rims from the same camera. A panel stops at its
      // silhouette, before its far edge could cross the near edge.
      const step = angle(0.86);
      const pitch = Math.max(step, 0.001);
      const radius = (426 * spread) / Math.tan(pitch / 2);
      const camera = 2850;
      const tangent = Math.acos(radius / (camera + radius));
      const panels = [];
      for (let d = -3; d <= 4; d++) {
        const a = (d - p) * pitch;
        if (Math.abs(a) >= tangent) continue;
        const quad = [];
        const w = 658 * size;
        for (const u of [-0.5, 0.5])
          for (const v of [-0.5, 0.5]) {
            const h = 1.25 * w * v;
            const y = radius * Math.sin(a) + h * Math.cos(a);
            const z = radius * (1 - Math.cos(a)) + h * Math.sin(a);
            const distance = 1 + z / camera;
            quad.push([540 + (u * w) / distance, 675 + y / distance, distance]);
          }
        if (quad[1][1] - quad[0][1] < 0.01) continue;
        panels.push({ i: at(d), frame: whole, quad, z: 0, drum: true });
      }
      return panels.sort(
        (a, b) => b.quad[0][2] + b.quad[1][2] - a.quad[0][2] - a.quad[1][2],
      );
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
      if (o.variation) {
        // Unwind into the next upright portrait while the front print
        // follows a short arc out of frame, at full scale.
        return range(7, (j) => {
          const t = 6 - j - p,
            u = Math.max(0, t),
            leave = Math.max(0, -t);
          const a = u * angle(1.32) - 1.15;
          const r = 358 * spread * ease(u / 2);
          const w = 780 * size * Math.exp(-0.32 * u) * ease(6 - u);
          return card(
            at(6 - j),
            540 + r * Math.cos(a) - 1450 * leave,
            675 + r * Math.sin(a) - 170 * Math.sin(Math.PI * leave),
            w,
            w * 1.22,
            0.23 * t,
          );
        });
      }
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
      const count = o.variation
        ? n
        : n < 6
          ? n * Math.ceil(6 / n)
          : Math.min(n, 12);
      for (let d = 0; d < count; d++) {
        const u = d - p,
          a = (u * tau) / count;
        const r = (368 * (o.radius ?? 100)) / 100;
        const w = o.variation
          ? Math.min(344, 1.22 * r * Math.sin(Math.PI / Math.max(count, 2))) *
            size
          : Math.min(345, 2650 / count) * size;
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
      // A registered crop grows from the chosen point. Both images remain
      // stationary so a face or a line of type never splits at the cut.
      const a = o.direction ? 1 - p : p;
      const h = 1350 * Math.min(1, a * 1.32),
        w = 1080 * a;
      return [
        { i: at(o.direction ? 1 : 0), frame: whole },
        {
          i: at(o.direction ? 0 : 1),
          frame: whole,
          mask: [x * (1 - w / 1080), y * (1 - h / 1350), w, h],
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
      if (o.variation)
        return p >= part && p < 1 - part
          ? [{ i: at(0), frame: [0, 0, 0, 0] }]
          : [{ i: at(p < part ? 0 : 1), frame: whole }];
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

export const supportsCaption = (layout) =>
  studyTitles.has(layout) ||
  ['chapter', 'poster', 'folio', 'catalogue', 'proof', 'byline'].includes(
    layout,
  );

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
export function drawType(
  ctx,
  slide,
  background,
  { i, p, k, n, nextLabel, progress, captionReveal },
  canvasSize,
) {
  const { sx, sy, unit } = axes(canvasSize);
  const kx = unit / sx,
    ky = unit / sy;
  const o = optionsOf(slide);
  const title = titleOf(slide),
    caption = slide.materials[i]?.label?.trim();
  const heading = letters(slide, 'title', background);
  // A free layer already has its own resolved mode, including rotation.
  const titleMotion = slide.isLayer
    ? slide.typeMotion
    : typeMotionOf(slide, 'title');
  const captionMotion = typeMotionOf(slide, 'caption', i);
  const motionFor = (key) => (key === 'caption' ? captionMotion : titleMotion);
  function revealAmount(key, motion) {
    if (slide.edit?.key === key) return;
    if (key === 'caption' && captionReveal !== undefined) return captionReveal;
    // Intertitles are only visible between the two photos. Align the
    // selected line's entrance and exit with that window.
    const explicit =
      key === 'caption'
        ? slide.materials[i]?.labelMotion
        : slide.lettering?.title?.typeMotion;
    if (
      slide.layout === 'chapter' &&
      slide.materials[i] &&
      explicit &&
      slide.cutPose == null
    ) {
      const hold = (o.pause ?? 24) / 100;
      return revealFor(
        slide,
        motion,
        (p - 0.5) / hold + 0.5,
        ((slide.duration ?? 6) * hold) / Math.max(1, n),
      );
    }
    return revealFor(slide, motion);
  }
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
  let row = slide.typeOrder || 0;
  function printText(key, text, x, y, paint = pen(heading)) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(kx, ky);
    // Cut a window in a stationary line. The glyphs, baseline and hit box
    // never translate. Repeated captions keep their uninterrupted hold.
    const exchange =
      key === 'caption' &&
      nextLabel &&
      nextLabel !== text &&
      slide.edit?.key !== 'caption';
    const motion = motionFor(key);
    const amount = revealAmount(key, motion);
    if (amount < 1) clipReveal(ctx, text, amount, paint.weight);
    if (exchange) {
      // Finish clearing the old caption before printing the new one. Two
      // different line lengths must never overprint each other.
      const out = progress < 0.5;
      const value = out ? text : nextLabel;
      clipReveal(ctx, value, Math.abs(1 - 2 * progress), paint.weight);
      drawLetters(ctx, value, 0, 0, paint);
    } else {
      const shift = lineTravel(motion, slide.typeTime ?? 0, row++);
      if (shift > 0 && shift < 1) {
        const m = ctx.measureText(text);
        const top = m.actualBoundingBoxAscent + 2;
        const h = top + m.actualBoundingBoxDescent + 2;
        const travel = h * 1.22;
        ctx.save();
        ctx.beginPath();
        ctx.rect(-5000, -top, 10000, h);
        ctx.clip();
        drawLetters(ctx, text, 0, -shift * travel, paint);
        drawLetters(ctx, text, 0, (1 - shift) * travel, paint);
        ctx.restore();
      } else drawLetters(ctx, text, 0, 0, paint);
    }
    if (slide.edit?.key === key)
      slide.edit.record(
        ctx,
        slide.layout === 'ticker' ? text.trimEnd() : text,
        0,
        0,
        undefined,
        undefined,
        slide.edit.turn,
      );
    ctx.restore();
  }
  const shift = (key, axis) => o[key + axis] || 0;
  const fits = {};
  function line(
    key,
    text,
    x,
    y,
    width,
    max,
    spacing,
    center = false,
    displayFit,
  ) {
    const style = letters(slide, key, background),
      paint = pen(style);
    const scale = (o[key + 'Size'] ?? 100) / 100;
    ctx.textAlign = center ? 'center' : 'left';
    const em = tracking(style.typeface, null);
    ctx.letterSpacing = (em === null ? spacing * scale : em * max) + 'px';
    ctx.font = fontStyle(style.typeface, max);
    const fit = (fits[key] ??= { layout: slide.layout, sizes: [] });
    const saved = key === 'caption' ? slide.materials[i]?.labelFit : style.fit;
    const base = Math.min(
      max,
      (max * width) /
        Math.max(
          1,
          ctx.measureText(text).width * kx,
          key === 'caption' && slide.typeMotion && slide.layout !== 'chapter'
            ? Math.max(
                ...slide.materials.map(
                  (m) => ctx.measureText(m?.label || '').width * kx,
                ),
              )
            : 0,
        ),
      fitLimit(saved, slide.layout, fit.sizes.length),
    );
    fit.sizes.push(base);
    const size = base * scale;
    ctx.font = fontStyle(style.typeface, size);
    const letterSpace = em === null ? spacing * scale : em * size;
    ctx.letterSpacing = letterSpace + 'px';
    let w = ctx.measureText(text).width * kx;
    x += shift(key, 'X');
    y += shift(key, 'Y');
    const startX = center ? x - w / 2 : x;
    const movement =
      motionFor(key) === 'tighten' && size < 60 && !nextLabel
        ? 'rise'
        : motionFor(key);
    const [dx, dy, factor] = lineOffset(
      movement,
      slide.typeTime ?? 0,
      row,
      startX,
      startX + w,
      y,
    );
    x += dx;
    y += dy;
    if (factor !== 1) {
      ctx.font = fontStyle(style.typeface, size * factor);
      ctx.letterSpacing = letterSpace * factor + 'px';
      w = ctx.measureText(text).width * kx;
    }
    printText(key, text, x, y, paint);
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
      fit: displayFit ?? (base < max || previous?.fit ? fit : undefined),
      size: Math.min(size * factor * kx, previous?.size ?? Infinity),
      spacing: letterSpace * factor * kx,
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
  // Size a display title once, against the longest line. Keep a common
  // baseline interval and preserve line breaks entered on the canvas.
  function display(x, y, w, h, limit = 3, center = false) {
    if (!hasTitle(slide) || !title) return;
    const words = title.split(/ +/);
    const lines = title.includes('\n') ? title.split('\n') : [];
    ctx.font = font(100);
    ctx.letterSpacing = tracking(heading.typeface, -0.04) * 100 + 'px';
    const measure = (t) => ctx.measureText(t).width;
    if (!lines.length) {
      const count = Math.min(limit, words.length);
      for (let l = 0; l < count; l++) {
        const left = count - l;
        const aim = measure(words.join(' ')) / left;
        let row = words.shift();
        while (
          words.length >= left &&
          (left === 1 ||
            Math.abs(measure(row + ' ' + words[0]) - aim) <
              Math.abs(measure(row) - aim))
        )
          row += ' ' + words.shift();
        lines.push(row);
      }
    }
    // Left-aligned headlines keep their first baseline while replacing
    // several lines with a shorter title. Centered titles keep their center.
    const rows =
      !center && heading.fit?.layout === slide.layout
        ? Math.max(lines.length, heading.fit.sizes.length)
        : lines.length;
    const px = Math.min(
      h / (ky * rows),
      fitLimit(heading.fit, slide.layout),
      (100 * w) / (Math.max(1, ...lines.map(measure)) * kx),
    );
    const step = (px * 0.95 * ky * (o.titleSize ?? 100)) / 100;
    const fit =
      px < h / ky
        ? { layout: slide.layout, sizes: Array(rows).fill(px) }
        : undefined;
    lines.forEach((l, j) =>
      line(
        'title',
        l,
        x,
        y + (j - (rows - 1) / 2) * step,
        w,
        px,
        -0.04 * px,
        center,
        fit,
      ),
    );
  }
  const wide = canvasSize.width / canvasSize.height > 1.18;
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
      case 'headline': {
        const gutter = m * kx;
        if (wide) {
          display(gutter, 594, 440 - gutter, 850);
          label(gutter, 1350 - (m + 24) * ky, 420 - gutter);
        } else {
          display(m, 234, b, 370, 2);
          label(m, 510, b);
        }
        break;
      }
      case 'interleaf':
        header(540, caption ? 639 : 675, 980, 204, true);
        if (caption) line('caption', caption, 540, 766, 880, 40, -1, true);
        break;
      case 'programme': {
        const guide = 44 * kx;
        number(guide, 343, Math.min(556, 348 / kx));
        header(guide, 1098, 1080 - 2 * guide, 232);
        label(guide, 1260, 1080 - 2 * guide);
        break;
      }
      case 'footnote': {
        const l = m * kx;
        if (wide) {
          display(l, 549, 374 - l, 760);
          mark(ruleMark, l, 1130, 363 - l, 3);
          label(l, 1214, 368 - l);
        } else {
          header(l, 116, 1080 - 2 * l, 188);
          mark(ruleMark, l, 242, 1080 - 2 * l, 2);
          label(l, 300, 1080 - 2 * l);
        }
        break;
      }
      case 'placard':
        display(540, caption ? 639 : 675, 930, 350, 2, true);
        if (caption) line('caption', caption, 540, 856, 820, 44, -1, true);
        break;
      case 'folio':
        if (wide) {
          display(m, 600, 356 - m, 822);
          mark(ruleMark, m, 1150, 355 - m, 2);
          label(m, 1242, 262 - m);
          number(355, 1241, 48, 'right');
          break;
        }
        header(m, 128, b, 181);
        mark(ruleMark, m, 1237, b, 2);
        label(m, 1290, b - 130);
        number(1080 - m, 1289, 52, 'right');
        break;
      case 'catalogue': {
        number(36, 188, 278);
        mark(ruleMark, 44, 349, 305, 3);
        display(44, 694, 302, 542, 4);
        label(44, 1263, 298);
        break;
      }
      case 'specimen': {
        const parts = titleLine.split(' '),
          cut = Math.ceil(parts.length / 2);
        const first = parts.slice(0, cut).join(' '),
          last = parts.slice(cut).join(' ');
        const y = 161;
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
        display(52, 675, 976, 960, 3);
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
    if (hasTitle(slide) && !Object.hasOwn(tickerMotions, titleMotion)) {
      line('title', title.replaceAll('\n', ' '), 540, 676, 1000, 183, -7, true);
    } else if (hasTitle(slide)) {
      ctx.fillStyle = color;
      const size = (183 * (o.titleSize ?? 100)) / 100;
      ctx.font = font(size);
      const letterSpace = tracking(heading.typeface, -7 / 183) * size;
      ctx.letterSpacing = letterSpace + 'px';
      const text = title.replaceAll('\n', ' ') + '      ',
        w = Math.max(1, ctx.measureText(text).width * kx);
      const origin =
        shift('title', 'X') +
        w * p * (o.speed ?? 1) * ((o.textDirection ?? o.direction) ? 1 : -1);
      for (let x = origin - Math.ceil(origin / w) * w; x < 1080; x += w)
        printText('title', text, x, y + 1);
      boxes.push({
        key: 'title',
        i,
        x: 0,
        y: y - (size * ky) / 2,
        w: 1080,
        h: size * ky,
        size: size * kx,
        spacing: letterSpace * kx,
        center: true,
        ...pen(heading),
        weight: pen(heading).weight * kx,
      });
    }
  } else if (slide.layout === 'poster') {
    const inset = o.margin ?? 44;
    const margin = wide
      ? Math.max(inset, (1080 - 1.95 * (o.height ?? 876) * kx) / 2)
      : inset;
    display(margin, 162, 1080 - 2 * margin, 240, 1);
    if (caption)
      block('caption', caption, margin, 1274, 948 - margin * 2, 52, -1);
    if (visibleMark(o, 'rule', slide, i))
      mark(ruleMark, margin, 1273, 948 - margin * 2, 2, [k / n, 1 / n]);
    mark(
      labelMark,
      'counter',
      pad(k + 1) + ' / ' + pad(n),
      1080 - margin,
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
