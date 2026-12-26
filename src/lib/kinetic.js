import { optionsOf } from './layout-options.js';
import { typeColor, drawType } from './choreography.js';
import { axes } from './size.js';

export const kineticNames = {
  wordRoll: 'Word roll',
  splitType: 'Split type',
  typeLoop: 'Type loop',
};
export const textOnly = (slide) => Object.hasOwn(kineticNames, slide.layout);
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
          !['serif', 'sans'].includes(l.typeface) ||
          !/^#[0-9a-f]{6}$/i.test(l.ink) ||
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
  return (slide.textLayers || []).flatMap((layer, i) => {
    const key = 'layer' + i;
    const copy = {
      layout: 'full',
      materials: [],
      motionText: layer.text,
      isLayer: true,
      ink: layer.ink,
      typeface: layer.typeface,
      editingType: slide.editingType === key ? 'title' : null,
      layoutOptions: {
        full: {
          showTitle: 1,
          titleX: layer.x,
          titleY: layer.y,
          titleSize: layer.size,
        },
      },
    };
    return drawType(ctx, copy, paper, { i }, size).map((box) => ({
      ...box,
      key,
    }));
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
  const color = slide.ink || typeColor(paper),
    scale = (o.titleSize ?? 100) / 100;
  const pad = (32 + (slide.gap || 0)) * unit,
    width = w - 2 * pad;
  const at = (k) => ((k % n) + n) % n;
  const time = ((phase * (slide.passes || 1)) % 1) * n,
    k = Math.floor(time),
    p = time - k;
  const progress = curve(p, slide.motion);
  const boxes = [];
  const serif = slide.typeface === 'serif';
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  function font(px) {
    ctx.font =
      (serif ? 'italic ' : 'bold ') +
      px +
      'px ' +
      (serif ? 'Georgia,serif' : '"Helvetica Neue",Arial,sans-serif');
    ctx.letterSpacing = -px * (serif ? 0.034 : 0.055) + 'px';
  }
  function measure(i, limit, maxWidth = width, flat = false) {
    const lines = flat
      ? [cards[i].replaceAll('\n', ' ')]
      : cards[i].split('\n');
    font(100);
    const length = Math.max(1, ...lines.map((l) => ctx.measureText(l).width));
    const px =
      Math.min(limit / lines.length, (100 * maxWidth) / length) * scale;
    return { i, lines, px, span: (length * px) / 100 };
  }
  function print(item, x, y, outline = false, hit = true) {
    const { i, lines, px, span } = item,
      key = 'card' + i,
      height = px * lines.length;
    if (
      x + span / 2 < 0 ||
      x - span / 2 > w ||
      y + height / 2 < 0 ||
      y - height / 2 > h
    )
      return;
    if (slide.editingType !== key) {
      font(px);
      ctx.lineWidth = Math.max(unit * 2.6, px * 0.018);
      lines.forEach((l, j) => {
        const top = y + (j - (lines.length - 1) / 2) * px;
        if (outline) ctx.strokeText(l, x, top);
        else ctx.fillText(l, x, top);
      });
    }
    if (hit)
      boxes.push({
        i,
        key,
        x: (x - span / 2) / sx,
        y: (y - height / 2) / sy,
        w: span / sx,
        h: height / sy,
        size: px / sx,
        spacing: (-px * 0.055) / sx,
        color,
        center: true,
      });
  }
  if (slide.editingType?.startsWith('card')) {
    const i = Number(slide.editingType.slice(4));
    if (i < n) print(measure(i, h * 0.38), cx, cy);
  } else if (slide.layout === 'wordRoll') {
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
      );
    }
    if (visible)
      for (const box of boxes) {
        const bottom = Math.min(box.y + box.h, (cy + half) / sy);
        box.y = Math.max(box.y, (cy - half) / sy);
        box.h = Math.max(0, bottom - box.y);
      }
  } else if (slide.layout === 'splitType') {
    const rows = o.slices ?? 5,
      lag = (o.delay ?? 32) / 100;
    const current = measure(k, h * 0.76),
      next = measure(at(k + 1), h * 0.76);
    const span =
      Math.max(current.px * current.lines.length, next.px * next.lines.length) *
      1.16;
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
        sign * (Math.max(cx, w - cx) + Math.max(current.span, next.span) / 2);
      print(current, cx - step * travel, cy, false, false);
      print(next, cx + step * (1 - travel), cy, false, false);
      ctx.restore();
    }
    const item = progress < 0.5 ? current : next;
    boxes.push({
      i: item.i,
      key: 'card' + item.i,
      x: (cx - item.span / 2) / sx,
      y: (cy - span / 2) / sy,
      w: item.span / sx,
      h: span / sy,
      size: item.px / sx,
      center: true,
      color,
    });
    const baseline = h - pad - 16 * unit;
    ctx.fillRect(pad, baseline, width, 2 * unit);
    ctx.fillRect(
      pad,
      baseline - 5 * unit,
      (width * (k + progress)) / n,
      5 * unit,
    );
    font(36 * unit);
    ctx.textAlign = 'left';
    ctx.fillText(
      String(item.i + 1).padStart(2, '0'),
      pad,
      baseline - 40 * unit,
    );
    ctx.textAlign = 'right';
    ctx.fillText(String(n).padStart(2, '0'), w - pad, baseline - 40 * unit);
  } else {
    const rows = o.rows ?? 5,
      row = (h - 2 * pad) / rows;
    const gap = Math.max(row * 0.22, 16 * unit);
    const items = cards.map((_, i) => measure(i, row * 1.1, Infinity, true));
    const period = items.reduce((sum, m) => sum + m.span + gap, 0);
    const travel = (k + progress) / n;
    for (let r = 0; r < rows; r++) {
      const dir = sign * (r % 2 ? -1 : 1),
        y = cy + (r - (rows - 1) / 2) * row;
      const start = cx - items[0].span / 2 + period * (r * 0.23 - dir * travel);
      for (
        let left = start - Math.ceil(start / period) * period;
        left < w;
        left += period
      ) {
        let x = left;
        for (const item of items) {
          print(item, x + item.span / 2, y, !!(r % 2));
          x += item.span + gap;
        }
      }
    }
  }
  ctx.restore();
  return boxes;
}
