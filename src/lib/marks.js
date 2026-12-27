import { clipReveal, revealFor } from './poster-motion.js';
import { fontFamily } from './fonts.js';
import { axes } from './size.js';
import { optionsOf } from './layout-options.js';
import { letters, pen, drawLetters, tracking } from './lettering.js';

// Automatically numbered labels remain live until their text is overridden.
// The editor and renderer use the same rectangles and canvas coordinates.
export const details = {
  splitType: ['counter', 'total', 'rule'],
  programme: ['counter'],
  footnote: ['rule'],
  folio: ['counter', 'rule'],
  catalogue: ['counter', 'rule'],
  specimen: ['counter'],
  byline: ['counter'],
  proof: ['counter', 'rule'],
  chapter: ['counter', 'arrow'],
  poster: ['counter', 'rule'],
  ticker: ['band'],
};
export const detailNames = {
  counter: 'Counter',
  total: 'Total',
  arrow: 'Arrow',
  rule: 'Line',
  band: 'Band',
};
export const detailOption = (key) =>
  key === 'counter' ? 'count' : key === 'band' ? 'bandHidden' : key;
export function visibleMark(o, key, slide, index = 0) {
  const value = o[detailOption(key)];
  if (value != null) return value === 0;
  if (key === 'band') return o.showTitle !== 0;
  if (key === 'rule' && slide?.layout === 'poster')
    return !o.count && !slide.materials[index]?.label?.trim();
  if (key === 'counter' && slide?.layout === 'specimen') {
    const title =
      slide.motionText ?? (slide.headline?.trim() || slide.projectTitle || '');
    return o.showTitle !== 0 && !/\s/.test(title.trim());
  }
  return key !== 'arrow';
}
export function labelStyle(slide, key, base) {
  const style = letters(slide, key, base);
  if (
    ['chapter', 'poster'].includes(slide.layout) &&
    key === 'counter' &&
    !slide.lettering?.[key]?.typeface
  )
    style.typeface = 'mono';
  return style;
}
export function fontStyle(face, size) {
  if (face && !['sans', 'serif', 'mono'].includes(face))
    return size + 'px "' + fontFamily(face) + '", sans-serif';
  if (face === 'mono') return size + 'px monospace';
  return face === 'serif'
    ? 'italic ' + size + 'px Georgia,serif'
    : 'bold ' + size + 'px "Helvetica Neue",Arial,sans-serif';
}
export function labelMark(
  ctx,
  slide,
  base,
  size,
  boxes,
  key,
  automatic,
  x,
  y,
  px,
  align = 'left',
) {
  const o = optionsOf(slide);
  if (!visibleMark(o, key, slide)) return;
  const { sx, sy, unit } = axes(size);
  const style = labelStyle(slide, key, base);
  const text = style.text ?? automatic;
  const paint = pen(style);
  const height = (px * (style.scale ?? 100)) / 100;
  x += o[key + 'X'] || 0;
  y += o[key + 'Y'] || 0;
  ctx.save();
  ctx.translate(x * sx, y * sy);
  ctx.scale(unit, unit);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = fontStyle(style.typeface, height);
  const space =
    height * tracking(style.typeface, style.typeface === 'mono' ? 0 : -0.045);
  ctx.letterSpacing = space + 'px';
  const w = (Math.max(16, ctx.measureText(text).width) * unit) / sx;
  const amount = revealFor(slide, style.typeMotion);
  if (amount < 1 && slide.edit?.key !== key)
    clipReveal(ctx, text, amount, paint.weight);
  drawLetters(ctx, text, 0, 0, paint);
  if (slide.edit?.key === key) slide.edit.record(ctx, text, 0, 0);
  ctx.restore();
  const h = (height * unit) / sy;
  boxes.push({
    ...paint,
    key,
    i: 0,
    value: text,
    automatic,
    x: x - (align === 'center' ? w / 2 : align === 'right' ? w : 0),
    y: y - h / 2,
    w,
    h,
    size: (height * unit) / sx,
    spacing: (space * unit) / sx,
    weight: (paint.weight * unit) / sx,
    center: align === 'center',
    align,
  });
}
export function ruleMark(ctx, slide, base, size, boxes, x, y, w, h, progress) {
  const o = optionsOf(slide);
  if (!visibleMark(o, 'rule')) return;
  const { sx, sy, unit } = axes(size);
  const style = letters(slide, 'rule', base);
  const width = (w * (style.scale ?? 100)) / 100;
  x += (w - width) / 2 + (o.ruleX || 0);
  y += o.ruleY || 0;
  const thickness = (style.weight || h) * unit;
  ctx.save();
  ctx.fillStyle = style.ink;
  ctx.fillRect(x * sx, y * sy, width * sx, thickness);
  if (progress && !o.indicator)
    ctx.fillRect(
      (x + width * progress[0]) * sx,
      y * sy - 5 * unit,
      width * progress[1] * sx,
      thickness + (slide.layout === 'poster' ? 9 : 3) * unit,
    );
  ctx.restore();
  boxes.push({
    key: 'rule',
    i: 0,
    x,
    y: y - 10,
    w: width,
    h: 20 + thickness / sy,
  });
}
