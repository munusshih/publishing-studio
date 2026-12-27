import { optionsOf } from './layout-options.js';
import { drawType } from './choreography.js';
import {
  letters,
  pen,
  drawLetters,
  validateLetters,
  validPen,
  fitLimit,
  validTextFit,
  validFace,
  tracking,
} from './lettering.js';
import { labelMark, ruleMark, fontStyle } from './marks.js';
import { axes } from './size.js';

import {
  typeMotionOf,
  validTypeMotion,
  clipReveal,
  revealFor,
} from './poster-motion.js';
export { kineticNames, textOnly } from './poster-motion.js';
export const cardLimit = 20,
  layerLimit = 12;

export function initialCards(slide, title) {
  const source =
    slide.motionText?.trim() || slide.headline?.trim() || title?.trim();
  if (!source || source === 'Untitled') return ['Form', 'Follows', 'Motion'];
  const parts = source
    .split(source.includes('\n') ? /\n+/ : /\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 1 && /^[\p{Script=Han}]+$/u.test(source))
    return Array.from(source).slice(0, cardLimit);
  return parts.slice(0, cardLimit).map((s) => s.slice(0, 120));
}

export function validateText(slide) {
  validateLetters(slide);
  const validText = (t) => typeof t === 'string' && t.length <= 120;
  const { textLayers, textCards } = slide;
  if (
    textCards !== undefined &&
    (!Array.isArray(textCards) ||
      !textCards.length ||
      textCards.length > cardLimit ||
      !textCards.every(validText))
  )
    throw Error('Invalid text cards.');
  if (
    textLayers !== undefined &&
    (!Array.isArray(textLayers) ||
      textLayers.length > layerLimit ||
      textLayers.some(
        (l) =>
          !l ||
          !validText(l.text) ||
          !validPen(l) ||
          !validTypeMotion(l.typeMotion, true) ||
          !validTextFit(l.fit) ||
          !validFace(l.typeface) ||
          !/^#[0-9a-f]{6}$/i.test(l.ink) ||
          (l.rotation !== undefined &&
            (!Number.isInteger(l.rotation) || Math.abs(l.rotation) > 180)) ||
          !Number.isInteger(l.size) ||
          l.size < 20 ||
          l.size > 220 ||
          !Number.isInteger(l.x) ||
          Math.abs(l.x) > 1080 ||
          !Number.isInteger(l.y) ||
          Math.abs(l.y) > 1350,
      ))
  )
    throw Error('Invalid text layer.');
}

// Layers keep their own position and style when the layout changes.
export function drawLayers(ctx, slide, paper, size) {
  const { sx, sy } = axes(size);
  return (slide.textLayers || []).flatMap((layer, i) => {
    const key = 'layer' + i;
    const motion = typeMotionOf(slide, key);
    const copy = {
      layout: 'full',
      materials: [],
      motionText: layer.text,
      isLayer: true,
      typeOrder: i,
      typeTime: slide.typeTime,
      typeElapsed: slide.typeElapsed,
      duration: slide.duration,
      typeMotion:
        motion === 'pivot' ? (layer.rotation ? null : 'glide') : motion,
      ink: layer.ink,
      typeface: layer.typeface,
      lettering: { title: layer },
      edit:
        slide.edit?.key === key
          ? { key: 'title', record: slide.edit.record }
          : null,
      layoutOptions: {
        full: {
          showTitle: 1,
          titleX: layer.x,
          titleY: layer.y,
          titleSize: layer.size,
        },
      },
    };
    const offsets = motion === 'belt' ? [0, -1080, 1080] : [0];
    return offsets.flatMap((offset) => {
      const x = layer.x + offset;
      if (Math.abs(x) > 1080 && offset) return [];
      copy.layoutOptions.full.titleX = x;
      const rotation = layer.rotation
        ? {
            cx: 540 + x,
            cy: 675 + layer.y,
            deg: layer.rotation,
            ratio: sy / sx,
          }
        : null;
      if (rotation) {
        ctx.save();
        ctx.translate(rotation.cx * sx, rotation.cy * sy);
        ctx.rotate((rotation.deg * Math.PI) / 180);
        ctx.translate(-rotation.cx * sx, -rotation.cy * sy);
        if (copy.edit) copy.edit.turn = rotation;
      }
      const boxes = drawType(ctx, copy, paper, { i }, size);
      if (rotation) ctx.restore();
      return boxes
        .filter((b) => b.x + b.w > 0 && b.x < 1080)
        .map((b) => ({ ...b, key, rotation }));
    });
  });
}

function curve(p, mode) {
  if (mode === 'linear') return p;
  if (mode === 'glide') return p - Math.sin(2 * Math.PI * p) / (4 * Math.PI);
  if (mode === 'none') return p < 0.75 ? 0 : (p - 0.75) * 4;
  const x = Math.max(0, (p - 0.34) / 0.66);
  return x * x * x * (10 + x * (6 * x - 15));
}

// Use physical pixels for the lettering and the common feed coordinates for hit tests.
export function drawKinetic(ctx, slide, paper, phase, size) {
  const { width: w, height: h } = size,
    { sx, sy, unit } = axes(size);
  const cards = slide.textCards || initialCards(slide, slide.projectTitle),
    n = cards.length;
  const o = optionsOf(slide),
    sign = o.direction ? -1 : 1;
  const cx = w / 2 + (o.titleX || 0) * sx,
    cy = h / 2 + (o.titleY || 0) * sy;
  const scale = (o.titleSize ?? 100) / 100;
  const pad = (32 + (slide.gap || 0)) * unit,
    width = w - 2 * pad;
  const at = (k) => ((k % n) + n) % n;
  const time = ((phase * (slide.passes || 1)) % 1) * n,
    k = Math.floor(time),
    p = time - k;
  const progress = curve(p, slide.motion);
  const boxes = [];
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  const spacing = (px, face) =>
    px * tracking(face, face === 'serif' ? -0.034 : -0.055);
  function font(px, style) {
    ctx.font = fontStyle(style.typeface, px);
    ctx.letterSpacing = spacing(px, style.typeface) + 'px';
  }
  function measure(i, limit, maxWidth = width, flat = false) {
    const lines = flat
      ? [cards[i].replaceAll('\n', ' ')]
      : cards[i].split('\n');
    const style = letters(slide, 'card' + i, paper);
    font(100, style);
    const length = Math.max(1, ...lines.map((l) => ctx.measureText(l).width));
    const base = Math.min(
      limit / lines.length,
      (100 * maxWidth) / length,
      fitLimit(style.fit, slide.layout) * unit,
    );
    const px = base * scale * ((style.scale ?? 100) / 100);
    const fit =
      base < limit && !flat
        ? { layout: slide.layout, sizes: [base / unit] }
        : undefined;
    return { i, style, lines, px, fit, span: (length * px) / 100 };
  }
  function print(item, x, y, alternate = false, clip, cardPhase) {
    const { i, style, lines, px, span } = item,
      key = 'card' + i,
      height = px * lines.length;
    x += (style.x || 0) * sx;
    y += (style.y || 0) * sy;
    if (
      x + span / 2 <= 0.001 ||
      x - span / 2 >= w - 0.001 ||
      y + height / 2 < 0 ||
      y - height / 2 > h
    )
      return;
    const paint = pen(style, alternate, Math.max(2.6, (px * 0.018) / unit));
    font(px, style);
    const fraction =
      slide.edit?.key === key
        ? undefined
        : revealFor(
            slide,
            style.typeMotion,
            cardPhase,
            (slide.duration ?? 6) /
              (n * (slide.passes || 1) * (slide.speed || 1)),
          );
    let index = 0;
    lines.forEach((l, j) => {
      const baseline = y + (j - (lines.length - 1) / 2) * px;
      if (fraction < 1) {
        ctx.save();
        clipReveal(ctx, l, fraction, paint.weight * unit, x);
      }
      drawLetters(ctx, l, x, baseline, paint, unit);
      if (fraction < 1) ctx.restore();
      if (slide.edit?.key === key)
        slide.edit.record(ctx, l, x, baseline, clip, index);
      index += l.length + 1;
    });
    const top = Math.max(y - height / 2, clip?.[0] ?? 0),
      bottom = Math.min(y + height / 2, clip?.[1] ?? h);
    if (top >= bottom) return;
    const previous = boxes.at(-1);
    if (
      clip &&
      previous?.key === key &&
      Math.abs(previous.x - (x - span / 2) / sx) < 0.001 &&
      Math.abs(previous.y + previous.h - top / sy) < 0.001
    ) {
      previous.h = bottom / sy - previous.y;
      return;
    }
    boxes.push({
      ...paint,
      i,
      key,
      x: (x - span / 2) / sx,
      y: top / sy,
      w: span / sx,
      h: (bottom - top) / sy,
      fit: item.fit,
      size: px / sx,
      spacing: spacing(px, style.typeface) / sx,
      weight: (paint.weight * unit) / sx,
      center: true,
    });
  }
  if (slide.layout === 'wordRoll') {
    const step = (h * (o.spacing ?? 28)) / 100;
    const reach = Math.ceil((h * 1.5) / step) + 1;
    const visible = o.visible ?? 0;
    const half = visible ? step * (visible === 1 ? 0.5 : 1.5) : Infinity;
    if (visible) {
      ctx.beginPath();
      ctx.rect(0, cy - half, w, half * 2);
      ctx.clip();
    }
    const items = new Map();
    for (let j = -reach; j <= reach; j++) {
      const offset = j - progress;
      if (Math.abs(offset) * step > half + step / 2) continue;
      const i = at(k + j);
      if (!items.has(i)) items.set(i, measure(i, step * 0.97));
      print(
        items.get(i),
        cx,
        cy + sign * step * offset,
        Math.abs(offset) > 0.5,
        visible ? [cy - half, cy + half] : undefined,
        0.5 - (offset * step) / Math.min(h, 2 * half),
      );
    }
  } else if (slide.layout === 'splitType') {
    const rows = o.slices ?? 5,
      lag = (o.delay ?? 32) / 100;
    const current = measure(k, h * 0.76),
      next = measure(at(k + 1), h * 0.76);
    const span =
      Math.max(current.px * current.lines.length, next.px * next.lines.length) *
        1.16 +
      2 *
        Math.max(Math.abs(current.style.y || 0), Math.abs(next.style.y || 0)) *
        sy;
    for (let r = 0; r < rows; r++) {
      const a = Math.round(cy + span * (r / rows - 0.5)),
        b = Math.round(cy + span * ((r + 1) / rows - 0.5));
      const travel = curve(
        Math.min(1, Math.max(0, (p - (lag * r) / (rows - 1)) / (1 - lag))),
        slide.motion,
      );
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, a, w, b - a);
      ctx.clip();
      const step =
        sign *
        (Math.max(cx, w - cx) +
          Math.max(current.span, next.span) / 2 +
          Math.max(
            Math.abs(current.style.x || 0),
            Math.abs(next.style.x || 0),
          ) *
            sx);
      print(current, cx - step * travel, cy, false, [a, b], 0.5 + travel);
      print(next, cx + step * (1 - travel), cy, false, [a, b], travel - 0.5);
      ctx.restore();
    }
    const item = progress < 0.5 ? current : next;
    const baseline = h - pad - 16 * unit;
    ruleMark(
      ctx,
      slide,
      paper,
      size,
      boxes,
      pad / sx,
      baseline / sy,
      width / sx,
      2,
      [0, (k + progress) / n],
    );
    labelMark(
      ctx,
      slide,
      paper,
      size,
      boxes,
      'counter',
      String(item.i + 1).padStart(2, '0'),
      pad / sx,
      (baseline - 40 * unit) / sy,
      36,
    );
    labelMark(
      ctx,
      slide,
      paper,
      size,
      boxes,
      'total',
      String(n).padStart(2, '0'),
      (w - pad) / sx,
      (baseline - 40 * unit) / sy,
      36,
      'right',
    );
  } else {
    const rows = o.rows ?? 5,
      row = (h - 2 * pad) / rows;
    const gap = Math.max(row * 0.22, 16 * unit);
    const items = cards.map((_, i) => measure(i, row * 1.1, Infinity, true));
    const period = items.reduce((sum, m) => sum + m.span + gap, 0);
    const extra = Math.max(...items.map((m) => Math.abs(m.style.x || 0))) * sx;
    const travel = (k + progress) / n;
    for (let r = 0; r < rows; r++) {
      const dir = sign * (r % 2 ? -1 : 1),
        y = cy + (r - (rows - 1) / 2) * row;
      const start = cx - items[0].span / 2 + period * (r * 0.23 - dir * travel);
      for (
        let left = start - Math.ceil((start + extra) / period) * period;
        left < w + extra;
        left += period
      ) {
        let x = left;
        for (const item of items) {
          const center = x + item.span / 2;
          print(
            item,
            center,
            y,
            !!(r % 2),
            undefined,
            0.5 - (dir * (center - w / 2)) / w,
          );
          x += item.span + gap;
        }
      }
    }
  }
  ctx.restore();
  return boxes;
}
